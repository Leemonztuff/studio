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
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { receiveStock } from './inventory-service';
import type { Purchase, PurchaseFormValues } from '@/hooks/use-purchases';
import type { PurchaseItem } from '@/hooks/use-purchases';

const generatePurchaseNumber = async (transaction: any, companyId: string): Promise<string> => {
    const purchasesCollectionRef = collection(db, `companies/${companyId}/purchases`);
    const q = query(purchasesCollectionRef, orderBy("purchaseNumber", "desc"), limit(1));
    // We need to use getDocs directly here as transaction.get() doesn't work on queries.
    // This is a calculated risk; in a high-concurrency environment, a dedicated counter document would be better.
    const querySnapshot = await getDocs(q); 
    if (querySnapshot.empty) {
      return "COM-001";
    }
    const lastNumber = querySnapshot.docs[0].data().purchaseNumber;
    const lastNum = parseInt(lastNumber.split("-")[1]);
    const newNum = (lastNum + 1).toString().padStart(3, '0');
    return `COM-${newNum}`;
};

const getItemRef = (companyId: string, itemId: string, itemType: 'product' | 'supply') => {
    const collectionName = itemType === 'product' ? 'products' : 'supplies';
    return doc(db, `companies/${companyId}/${collectionName}`, itemId);
};

/**
 * Creates a new purchase and handles all related financial and inventory transactions.
 * 
 * @param companyId The ID of the company.
 * @param purchaseData The data for the new purchase from the form.
 */
export async function createPurchase(companyId: string, purchaseData: PurchaseFormValues): Promise<void> {
    await runTransaction(db, async (transaction) => {
        const getCollection = (name: string) => collection(db, `companies/${companyId}/${name}`);

        const supplierRef = doc(getCollection("suppliers"), purchaseData.supplierId);
        const supplierSnap = await transaction.get(supplierRef);
        if (!supplierSnap.exists()) throw new Error("Supplier not found");
        const supplierName = supplierSnap.data().name;

        const purchaseNumber = await generatePurchaseNumber(transaction, companyId);

        let total = 0;
        const items: PurchaseItem[] = [];
        for (const item of purchaseData.items) {
            const itemRef = getItemRef(companyId, item.itemId, item.itemType);
            const itemSnap = await transaction.get(itemRef);
            if (!itemSnap.exists()) throw new Error(`Ítem no encontrado: ${item.itemId}`);
            
            total += item.quantity * item.unitCost;
            items.push({ ...item, itemName: itemSnap.data().name });
        }

        const newPurchaseRef = doc(getCollection("purchases"));
        
        // 1. Update stock if received
        if (purchaseData.status === 'received') {
          await receiveStock(transaction, companyId, items, purchaseData.warehouseId);
        }
        
        // 2. Create cash flow entry and update treasury account
        const cashFlowRef = doc(getCollection("cash_flow_entries"));
        const accountRef = doc(getCollection("treasury_accounts"), purchaseData.treasuryAccountId);
        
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
