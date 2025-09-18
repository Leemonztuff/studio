
/**
 * @fileOverview Work Order Service
 *
 * This service centralizes the business logic for creating and managing work orders.
 * It handles all transactional database operations, including stock updates via the
 * inventory service and production batch management.
 */
'use server';

import { 
    doc, 
    collection, 
    runTransaction, 
    serverTimestamp,
    query,
    orderBy,
    limit,
    getDocs,
    Timestamp,
    where
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { receiveStock, dispatchStock } from './inventory-service';
import type { WorkOrder, WorkOrderFormValues } from '@/hooks/use-work-orders';
import type { ProductionBatchInput } from '@/hooks/use-production-batches';

const getItemRef = (companyId: string, itemId: string, itemType: 'product' | 'supply') => {
    const collectionName = itemType === 'product' ? 'products' : 'supplies';
    return doc(db, `companies/${companyId}/${collectionName}`, itemId);
};

export const generateWorkOrderNumber = async (companyId: string): Promise<string> => {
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

export const generateAdjustmentNumber = async (companyId: string): Promise<string> => {
    const adjustmentsCollectionRef = collection(db, `companies/${companyId}/inventory_adjustments`);
    const q = query(adjustmentsCollectionRef, orderBy("adjustmentNumber", "desc"), limit(1));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return "AJ-00001";
    }
    const lastNumberStr = querySnapshot.docs[0].data().adjustmentNumber;
    if (!lastNumberStr || !lastNumberStr.includes('-')) return "AJ-00001";
    
    const lastNum = parseInt(lastNumberStr.split("-")[1], 10);
    if (isNaN(lastNum)) {
        return "AJ-00001";
    }
    const newNum = (lastNum + 1).toString().padStart(5, "0");
    return `AJ-${newNum}`;
};

/**
 * Creates a new Work Order and its corresponding Production Batch.
 * @param companyId The ID of the company.
 * @param formData The form data for the new work order.
 */
export async function createWorkOrder(companyId: string, formData: WorkOrderFormValues): Promise<void> {
    await runTransaction(db, async (transaction) => {
        const getCollection = (name: string) => collection(db, `companies/${companyId}/${name}`);
        
        const workOrderNumber = await generateWorkOrderNumber(companyId);
        
        const getItemName = async (itemId: string, itemType: 'product' | 'supply') => {
            const itemRef = getItemRef(companyId, itemId, itemType);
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
        
        const newWorkOrderRef = doc(getCollection("work_orders"));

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
        const newBatchRef = doc(getCollection("production_batches"));
        const newBatchData: ProductionBatchInput = {
            batchNumber: workOrderNumber,
            productName: resultingProduct.itemName,
            quantity: resultingProduct.quantity,
            status: "pending",
            workOrderId: newWorkOrderRef.id,
        };
         transaction.set(newBatchRef, {...newBatchData, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    });
}

/**
 * Changes the status of a Work Order and performs all related operations.
 * @param companyId The ID of the company.
 * @param workOrderId The ID of the work order to update.
 * @param newStatus The new status for the work order.
 */
export async function changeWorkOrderStatus(companyId: string, workOrderId: string, newStatus: WorkOrder['status']): Promise<void> {
    const getCollection = (name: string) => collection(db, `companies/${companyId}/${name}`);
    
    await runTransaction(db, async (transaction) => {
        const workOrderRef = doc(getCollection("work_orders"), workOrderId);
        const workOrderSnap = await transaction.get(workOrderRef);
        if (!workOrderSnap.exists()) throw new Error("Orden de trabajo no encontrada.");

        const workOrder = workOrderSnap.data() as WorkOrder;
        const oldStatus = workOrder.status;

        if (oldStatus === newStatus) return;
        
        // Find the associated production batch
        const batchesCollectionRef = getCollection("production_batches");
        const q = query(batchesCollectionRef, where("workOrderId", "==", workOrderId), limit(1));
        const batchDocs = await getDocs(q); // getDocs can be used inside transaction for queries
        let batchRef = null;
        if (!batchDocs.empty) {
            batchRef = batchDocs.docs[0].ref;
        }

        if (oldStatus === 'pending' && newStatus === 'in_process') {
            // Dispatch source materials from stock
            await dispatchStock(transaction, companyId, workOrder.sourceMaterials.map(m => ({ productId: m.itemId, itemType: m.itemType, quantity: m.quantity })), workOrder.sourceWarehouseId);
        } else if (oldStatus === 'in_process' && newStatus === 'completed') {
            // Receive resulting product into stock
            await receiveStock(transaction, companyId, [workOrder.resultingProduct], workOrder.destinationWarehouseId);
        } else if (newStatus === 'cancelled') {
            if (oldStatus === 'in_process') {
                // If cancelled while in process, return the source materials to stock
                await receiveStock(transaction, companyId, workOrder.sourceMaterials, workOrder.sourceWarehouseId);
            }
        } else {
            throw new Error(`Transición de estado no válida de ${oldStatus} a ${newStatus}.`);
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
}
