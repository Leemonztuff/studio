
/**
 * @fileOverview Purchase Service
 *
 * This service centralizes the business logic for creating and managing purchases.
 * It ensures that all related operations (stock updates, treasury updates) are
 * handled atomically and consistently.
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
    increment,
    Timestamp,
    where,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { receiveStock } from './inventory-service';
import type { Purchase, PurchaseFormValues, PurchaseUpdateInput } from '@/hooks/use-purchases';
import type { PurchaseItem } from '@/hooks/use-purchases';

const generatePurchaseNumber = async (companyId: string): Promise<string> => {
    const purchasesCollectionRef = collection(db, `companies/${companyId}/purchases`);
    const q = query(purchasesCollectionRef, orderBy("purchaseNumber", "desc"), limit(1));
    const querySnapshot = await getDocs(q); 
    if (querySnapshot.empty) {
      return "COM-001";
    }
    const lastNumber = querySnapshot.docs[0].data().purchaseNumber;
    if (!lastNumber || !lastNumber.includes('-')) return "COM-001";
    const lastNum = parseInt(lastNumber.split("-")[1], 10);
    if(isNaN(lastNum)) return "COM-001";
    const newNum = (lastNum + 1).toString().padStart(3, '0');
    return `COM-${newNum}`;
};

const getItemRef = (companyId: string, itemId: string, itemType: 'product' | 'supply') => {
    const collectionName = itemType === 'product' ? 'products' : 'supplies';
    return doc(db, `companies/${companyId}/${collectionName}`, itemId);
};

const getCompanyCollection = (companyId: string, name: string) => collection(db, `companies/${companyId}/${name}`);

/**
 * Creates a new purchase and handles all related financial and inventory transactions.
 * 
 * @param companyId The ID of the company.
 * @param purchaseData The data for the new purchase from the form.
 */
export async function createPurchase(companyId: string, purchaseData: PurchaseFormValues): Promise<void> {
    await runTransaction(db, async (transaction) => {
        
        const supplierRef = doc(getCompanyCollection(companyId, "suppliers"), purchaseData.supplierId);
        const supplierSnap = await transaction.get(supplierRef);
        if (!supplierSnap.exists()) throw new Error("Supplier not found");
        const supplierName = supplierSnap.data().name;

        const purchaseNumber = await generatePurchaseNumber(companyId);

        let total = 0;
        const items: PurchaseItem[] = [];
        for (const item of purchaseData.items) {
            const itemRef = getItemRef(companyId, item.itemId, item.itemType);
            const itemSnap = await transaction.get(itemRef);
            if (!itemSnap.exists()) throw new Error(`Ítem no encontrado: ${item.itemId}`);
            
            total += item.quantity * item.unitCost;
            items.push({ ...item, itemName: itemSnap.data().name });
        }

        const newPurchaseRef = doc(getCompanyCollection(companyId, "purchases"));
        
        // 1. Update stock if received
        if (purchaseData.status === 'received') {
          await receiveStock(transaction, companyId, items, purchaseData.warehouseId);
        }
        
        // 2. Create cash flow entry and update treasury account
        const cashFlowRef = doc(getCompanyCollection(companyId, "cash_flow_entries"));
        const accountRef = doc(getCompanyCollection(companyId, "treasury_accounts"), purchaseData.treasuryAccountId);
        
        transaction.set(cashFlowRef, {
            date: Timestamp.fromDate(purchaseData.date),
            type: "expense",
            amount: total,
            treasuryAccountId: purchaseData.treasuryAccountId,
            description: `Compra N° ${purchaseNumber} a ${supplierName}`,
            relatedDocumentId: newPurchaseRef.id,
            relatedDocumentType: "purchase",
            createdAt: serverTimestamp(),
        });
        transaction.update(accountRef, { currentBalance: increment(-total) });

        // 3. Create the purchase document
        const newPurchaseData: Omit<Purchase, 'id' | 'createdAt'> = {
            purchaseNumber,
            supplierId: purchaseData.supplierId,
            supplierName,
            warehouseId: purchaseData.warehouseId,
            treasuryAccountId: purchaseData.treasuryAccountId,
            date: Timestamp.fromDate(purchaseData.date),
            status: purchaseData.status,
            items,
            total,
            notes: purchaseData.notes || '',
        };
        transaction.set(newPurchaseRef, { ...newPurchaseData, createdAt: serverTimestamp() });
    });
}

/**
 * Updates an existing purchase and adjusts all related financial and inventory transactions.
 * 
 * @param companyId The ID of the company.
 * @param purchaseId The ID of the purchase to update.
 * @param purchaseData The new data for the purchase.
 */
export async function updatePurchase(companyId: string, purchaseId: string, purchaseData: PurchaseUpdateInput): Promise<void> {
    await runTransaction(db, async (transaction) => {
        const purchaseRef = doc(getCompanyCollection(companyId, "purchases"), purchaseId);
        const purchaseSnap = await transaction.get(purchaseRef);
        if (!purchaseSnap.exists()) throw new Error("Purchase not found.");

        const oldData = purchaseSnap.data() as Purchase;
        const oldStatus = oldData.status;
        const newStatus = purchaseData.status || oldStatus;
        const newWarehouseId = purchaseData.warehouseId || oldData.warehouseId;
        const newTreasuryAccountId = purchaseData.treasuryAccountId || oldData.treasuryAccountId;

        // Revert old transaction
        if (oldStatus === 'received') {
            const itemsToSubtract = oldData.items.map(i => ({...i, quantity: -i.quantity, itemId: i.itemId, itemType: i.itemType}));
            await receiveStock(transaction, companyId, itemsToSubtract, oldData.warehouseId);
        }
        const oldAccountRef = doc(getCompanyCollection(companyId, "treasury_accounts"), oldData.treasuryAccountId);
        transaction.update(oldAccountRef, { currentBalance: increment(oldData.total) });

        const cashFlowQuery = query(getCompanyCollection(companyId, "cash_flow_entries"), where("relatedDocumentId", "==", purchaseId), limit(1));
        const cashFlowDocs = await getDocs(cashFlowQuery);
        const cashFlowDoc = cashFlowDocs.docs[0];

        const supplierId = purchaseData.supplierId || oldData.supplierId;
        const supplierRef = doc(db, `companies/${companyId}/suppliers`, supplierId);
        const supplierSnap = await transaction.get(supplierRef);
        if (!supplierSnap.exists()) throw new Error("Supplier not found");
        const supplierName = supplierSnap.data().name;

        let total = oldData.total;
        let items: PurchaseItem[] = oldData.items;

        if(purchaseData.items) {
            total = 0;
            const itemsPromises = purchaseData.items.map(async (item) => {
                const itemRef = getItemRef(companyId, item.itemId, item.itemType);
                const itemSnap = await transaction.get(itemRef);
                if (!itemSnap.exists()) throw new Error(`Ítem no encontrado: ${item.itemId}`);
                total += item.quantity * item.unitCost;
                return { ...item, itemName: itemSnap.data().name };
            });
            items = await Promise.all(itemsPromises);
        }
        
        const updateData: any = {
            ...purchaseData,
            supplierName,
            items,
            total,
            date: purchaseData.date ? Timestamp.fromDate(purchaseData.date) : oldData.date,
        };
        
        if (purchaseData.notes === undefined) updateData.notes = oldData.notes || '';
        else updateData.notes = purchaseData.notes;

        // Apply new transaction
        if (newStatus === 'received') {
            await receiveStock(transaction, companyId, items, newWarehouseId);
        }
        const newAccountRef = doc(getCompanyCollection(companyId, "treasury_accounts"), newTreasuryAccountId);
        transaction.update(newAccountRef, { currentBalance: increment(-total) });

        if (cashFlowDoc) {
            transaction.update(cashFlowDoc.ref, {
                date: updateData.date,
                amount: total,
                treasuryAccountId: newTreasuryAccountId,
                description: `Compra N° ${oldData.purchaseNumber} a ${supplierName}`,
            });
        }

        transaction.update(purchaseRef, updateData);
    });
}

/**
 * Deletes a purchase and reverts all related financial and inventory transactions.
 * 
 * @param companyId The ID of the company.
 * @param purchaseId The ID of the purchase to delete.
 */
export async function deletePurchase(companyId: string, purchaseId: string): Promise<void> {
    await runTransaction(db, async (transaction) => {
        const purchaseRef = doc(getCompanyCollection(companyId, "purchases"), purchaseId);
        const purchaseSnap = await transaction.get(purchaseRef);
        if (!purchaseSnap.exists()) throw new Error("Compra no encontrada.");

        const purchase = purchaseSnap.data() as Purchase;
        
        // Revert changes
        if (purchase.status === 'received') {
            const itemsToSubtract = purchase.items.map(i => ({...i, quantity: -i.quantity, itemId: i.itemId, itemType: i.itemType}));
            await receiveStock(transaction, companyId, itemsToSubtract, purchase.warehouseId);
        }
        const accountRef = doc(getCompanyCollection(companyId, "treasury_accounts"), purchase.treasuryAccountId);
        transaction.update(accountRef, { currentBalance: increment(purchase.total) });

        const cashFlowQuery = query(getCompanyCollection(companyId, "cash_flow_entries"), where("relatedDocumentId", "==", purchaseId), limit(1));
        const cashFlowSnapshot = await getDocs(cashFlowQuery);
        if(!cashFlowSnapshot.empty) {
            transaction.delete(cashFlowSnapshot.docs[0].ref);
        }

        transaction.delete(purchaseRef);
    });
}
