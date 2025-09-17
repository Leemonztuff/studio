
"use client";

import { useCallback } from "react";
import {
  Timestamp,
  doc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  runTransaction,
  serverTimestamp,
  increment,
  where,
  WriteBatch,
  Transaction,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company.tsx";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";
import type { ProductionStatus, ProductionBatchInput } from "./use-production-batches";
import { receiveStock } from "@/services/inventory-service";


interface WorkOrderItem {
  itemId: string;
  itemType: "product" | "supply";
  itemName: string;
  quantity: number;
}

export interface WorkOrder {
  id: string;
  workOrderNumber: string;
  description: string;
  status: "pending" | "in_process" | "completed" | "cancelled";
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  date: Timestamp;
  completedDate?: Timestamp;
  sourceMaterials: WorkOrderItem[];
  resultingProduct: WorkOrderItem;
  notes?: string;
  createdAt: Timestamp;
}

export type WorkOrderFormValues = {
  description: string;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  date: Date;
  sourceMaterials: {
    itemId: string;
    itemType: "product" | "supply";
    quantity: number;
  }[];
  resultingProduct: {
    itemId: string;
    itemType: "product" | "supply";
    quantity: number;
  };
  notes?: string;
};

const getItemRef = (companyId: string, itemId: string, itemType: 'product' | 'supply') => {
    const collectionName = itemType === 'product' ? 'products' : 'supplies';
    return doc(db, `companies/${companyId}/${collectionName}`, itemId);
};


const updateStock = async (
    transaction: Transaction,
    companyId: string,
    items: { itemId: string; itemType: "product" | "supply"; quantity: number }[],
    warehouseId: string,
    operation: 'add' | 'subtract'
  ) => {
    if (!companyId) return;

    for (const item of items) {
        const itemRef = getItemRef(companyId, item.itemId, item.itemType);
        const itemSnap = await transaction.get(itemRef);
        
        if (itemSnap.exists() && itemSnap.data().stockTracking) {
            const quantity = operation === 'add' ? item.quantity : -item.quantity;
            const stockUpdateField = `stock.${warehouseId}.physical`; // Work orders deal with physical stock
            transaction.update(itemRef, {
                [stockUpdateField]: increment(quantity)
            });
        }
    }
};

const generateWorkOrderNumber = async (companyId: string): Promise<string> => {
    const workOrdersCollectionRef = collection(db, `companies/${companyId}/work_orders`);
    const q = query(workOrdersCollectionRef, orderBy("workOrderNumber", "desc"), limit(1));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return "OT-00001";
    }
    const lastNumberStr = querySnapshot.docs[0].data().workOrderNumber;
    if (!lastNumberStr || !lastNumberStr.includes('-')) return "OT-00001";
    
    const lastNum = parseInt(lastNumberStr.split("-")[1], 10);
    if (isNaN(lastNum)) return "OT-00001";
    
    const newNum = (lastNum + 1).toString().padStart(5, "0");
    return `OT-${newNum}`;
};

export function useWorkOrders() {
  const { activeCompany } = useCompany();
  const { toast } = useToast();
  const {
    data: workOrders,
    loading,
    error,
    deleteItem,
  } = useCollection<WorkOrder>("work_orders");
  
  const getWorkOrdersCollection = useCallback(() => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/work_orders`);
  }, [activeCompany]);

  const addWorkOrder = useCallback(
    async (formData: WorkOrderFormValues) => {
      if (!activeCompany) throw new Error("No active company found");
      try {
        await runTransaction(db, async (transaction) => {
            const workOrderNumber = await generateWorkOrderNumber(activeCompany.id);
            
            const getItemName = async (itemId: string, itemType: 'product' | 'supply') => {
                const itemRef = getItemRef(activeCompany.id, itemId, itemType);
                const itemSnap = await transaction.get(itemRef);
                if (!itemSnap.exists()) throw new Error(`Ítem no encontrado: ${itemId}`);
                return itemSnap.data().name;
            }

            const sourceMaterials = await Promise.all(formData.sourceMaterials.map(async item => ({
                ...item,
                itemName: await getItemName(item.itemId, item.itemType),
            })));

            const resultingProduct = { 
                ...formData.resultingProduct,
                itemName: await getItemName(formData.resultingProduct.itemId, formData.resultingProduct.itemType),
            };
            
            const newWorkOrderRef = doc(getWorkOrdersCollection());

            const newWorkOrder: Omit<WorkOrder, 'id'> = {
                workOrderNumber,
                description: formData.description,
                status: "pending",
                sourceWarehouseId: formData.sourceWarehouseId,
                destinationWarehouseId: formData.destinationWarehouseId,
                date: Timestamp.fromDate(formData.date),
                sourceMaterials,
                resultingProduct,
                notes: formData.notes,
                createdAt: serverTimestamp() as Timestamp,
            };
            
            transaction.set(newWorkOrderRef, newWorkOrder);

            // Create the corresponding production batch
            const newBatchRef = doc(collection(db, `companies/${activeCompany.id}/production_batches`));
            const newBatchData: ProductionBatchInput = {
                batchNumber: workOrderNumber,
                productName: resultingProduct.itemName,
                quantity: resultingProduct.quantity,
                status: "pending",
                workOrderId: newWorkOrderRef.id,
            };
             transaction.set(newBatchRef, {...newBatchData, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        });

        toast({
            title: "Orden de Trabajo Creada",
            description: "La nueva orden de trabajo y su lote de producción han sido registrados.",
        });

      } catch (error: any) {
         console.error("Error adding work order: ", error);
         toast({
            title: "Error al crear OT",
            description: error.message || "No se pudo registrar la orden de trabajo.",
            variant: "destructive",
         });
         throw error;
      }
    }, [activeCompany, getWorkOrdersCollection, toast]);

    const updateWorkOrderStatus = useCallback(async (workOrderId: string, newStatus: WorkOrder['status']) => {
        if (!activeCompany) throw new Error("No active company found");
        try {
            await runTransaction(db, async (transaction) => {
                const workOrderRef = doc(getWorkOrdersCollection(), workOrderId);
                const workOrderSnap = await transaction.get(workOrderRef);
                if (!workOrderSnap.exists()) throw new Error("Orden de trabajo no encontrada.");

                const workOrder = workOrderSnap.data() as WorkOrder;
                const oldStatus = workOrder.status;

                if (oldStatus === newStatus) return;
                
                // Find the associated production batch
                const batchesCollectionRef = collection(db, `companies/${activeCompany.id}/production_batches`);
                const q = query(batchesCollectionRef, where("workOrderId", "==", workOrderId), limit(1));
                const batchSnapshot = await getDocs(q);

                let batchRef: any = null;
                if (!batchSnapshot.empty) {
                    batchRef = batchSnapshot.docs[0].ref;
                }

                if (oldStatus === 'pending' && newStatus === 'in_process') {
                    await updateStock(transaction, activeCompany.id, workOrder.sourceMaterials, workOrder.sourceWarehouseId, 'subtract');
                } else if (oldStatus === 'in_process' && newStatus === 'completed') {
                    // Use the new centralized service to receive stock
                    await receiveStock(transaction, activeCompany.id, [workOrder.resultingProduct], workOrder.destinationWarehouseId);
                } else {
                    // Allow cancellation from pending or in_process
                    if (newStatus !== 'cancelled') {
                      throw new Error(`Transición de estado no válida de ${oldStatus} a ${newStatus}.`);
                    }
                    if (oldStatus === 'in_process') {
                        // If cancelled while in process, return the source materials to stock
                        await updateStock(transaction, activeCompany.id, workOrder.sourceMaterials, workOrder.sourceWarehouseId, 'add');
                    }
                }

                const updateData: any = { status: newStatus };
                if (newStatus === 'completed') {
                    updateData.completedDate = serverTimestamp();
                }

                transaction.update(workOrderRef, updateData);

                if (batchRef) {
                  transaction.update(batchRef, { status: newStatus, updatedAt: serverTimestamp() });
                }

            });
            
            toast({
                title: "Estado Actualizado",
                description: `La orden de trabajo ahora está: ${newStatus}.`,
            });
        } catch (error: any) {
            console.error("Error updating work order status:", error);
            toast({
                title: "Error al actualizar estado",
                description: error.message || "No se pudo cambiar el estado de la OT.",
                variant: "destructive",
            });
            throw error;
        }

    }, [activeCompany, getWorkOrdersCollection, toast]);


  return { workOrders, loading, error, addWorkOrder, updateWorkOrderStatus, deleteItem };
}
