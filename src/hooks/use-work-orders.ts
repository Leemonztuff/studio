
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
  WriteBatch,
  Transaction,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";

interface WorkOrderItem {
  productId: string;
  productName: string;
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
    productId: string;
    quantity: number;
  }[];
  resultingProduct: {
    productId: string;
    quantity: number;
  };
  notes?: string;
};

const updateStock = async (
    transaction: Transaction,
    companyId: string,
    items: { productId: string; quantity: number }[],
    warehouseId: string,
    operation: 'add' | 'subtract'
  ) => {
    if (!companyId) return;

    for (const item of items) {
        const productRef = doc(db, `companies/${companyId}/products`, item.productId);
        const productSnap = await transaction.get(productRef);
        
        if (productSnap.exists() && productSnap.data().stockTracking) {
            const quantity = operation === 'add' ? item.quantity : -item.quantity;
            const stockUpdateField = `stock.${warehouseId}`;
            transaction.update(productRef, {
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
    addItem,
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
            
            const sourceMaterialsPromises = formData.sourceMaterials.map(async item => {
                const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
                const productSnap = await transaction.get(productRef);
                if (!productSnap.exists()) throw new Error(`Material de origen no encontrado: ${item.productId}`);
                return { ...item, productName: productSnap.data().name };
            });

            const resultingProductRef = doc(db, `companies/${activeCompany.id}/products`, formData.resultingProduct.productId);
            const resultingProductSnap = await transaction.get(resultingProductRef);
            if (!resultingProductSnap.exists()) throw new Error(`Producto resultante no encontrado: ${formData.resultingProduct.productId}`);

            const sourceMaterials = await Promise.all(sourceMaterialsPromises);
            const resultingProduct = { 
                ...formData.resultingProduct,
                productName: resultingProductSnap.data().name,
             };
            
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
            
            const newWorkOrderRef = doc(getWorkOrdersCollection());
            transaction.set(newWorkOrderRef, newWorkOrder);
        });

        toast({
            title: "Orden de Trabajo Creada",
            description: "La nueva orden de trabajo ha sido registrada.",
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

                if (oldStatus === newStatus) return; // No change

                // Logic for stock updates
                if (oldStatus === 'pending' && newStatus === 'in_process') {
                    // Decrement source materials
                    await updateStock(transaction, activeCompany.id, workOrder.sourceMaterials, workOrder.sourceWarehouseId, 'subtract');
                } else if (oldStatus === 'in_process' && newStatus === 'completed') {
                    // Increment resulting product
                    await updateStock(transaction, [workOrder.resultingProduct], workOrder.destinationWarehouseId, 'add');
                } else {
                    // Add logic for reversal if needed (e.g., cancelling an in_process order)
                    // For now, we only support forward progression
                    throw new Error(`Transición de estado no válida de ${oldStatus} a ${newStatus}.`);
                }

                const updateData: any = { status: newStatus };
                if (newStatus === 'completed') {
                    updateData.completedDate = serverTimestamp();
                }

                transaction.update(workOrderRef, updateData);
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
