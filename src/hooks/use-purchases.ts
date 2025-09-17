
"use client";

import { useCallback } from "react";
import {
  Timestamp,
  doc,
  getDoc,
  increment,
  runTransaction,
  Transaction,
  WriteBatch,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  where,
  serverTimestamp
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";
import { useCollection } from "./use-collection";

interface PurchaseItem {
  itemId: string;
  itemType: "product" | "supply";
  itemName: string;
  quantity: number;
  unitCost: number;
}

export interface Purchase {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  warehouseId: string; // Warehouse to receive the stock
  treasuryAccountId: string; // Account the payment comes from
  date: Timestamp;
  status: "pending" | "received" | "cancelled";
  items: PurchaseItem[];
  total: number;
  notes?: string;
  createdAt: Timestamp;
}

export type PurchaseFormValues = {
  supplierId: string;
  warehouseId: string;
  treasuryAccountId: string;
  date: Date;
  items: {
    itemId: string;
    itemType: "product" | "supply";
    quantity: number;
    unitCost: number;
  }[];
  status: Purchase['status'];
  notes?: string;
};

export type PurchaseUpdateInput = Partial<PurchaseFormValues>;

const getItemRef = (companyId: string, itemId: string, itemType: 'product' | 'supply') => {
    const collectionName = itemType === 'product' ? 'products' : 'supplies';
    return doc(db, `companies/${companyId}/${collectionName}`, itemId);
};

export function usePurchases() {
  const { activeCompany } = useCompany();
  const {
    data: purchases,
    loading,
    error,
  } = useCollection<Purchase>("purchases");
  const { toast } = useToast();

   const getCollection = useCallback((collectionName: string) => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/${collectionName}`);
  }, [activeCompany]);


  const updateStock = async (
    transactionOrBatch: Transaction | WriteBatch,
    companyId: string,
    items: { itemId: string; itemType: 'product' | 'supply', quantity: number }[],
    warehouseId: string,
    operation: 'add' | 'subtract'
  ) => {
    if (!companyId) return;

    for (const item of items) {
        const itemRef = getItemRef(companyId, item.itemId, item.itemType);
        
        const itemSnap = 'get' in transactionOrBatch 
          ? await transactionOrBatch.get(itemRef) 
          : await getDoc(itemRef);
        
        if (itemSnap.exists() && itemSnap.data().stockTracking) {
            const quantity = operation === 'add' ? item.quantity : -item.quantity;
            const stockUpdateField = `stock.${warehouseId}`;
            transactionOrBatch.update(itemRef, {
                [stockUpdateField]: increment(quantity)
            });
        }
    }
  };

  const generatePurchaseNumber = async (): Promise<string> => {
    const purchasesCollectionRef = getCollection("purchases");
    const q = query(purchasesCollectionRef, orderBy("purchaseNumber", "desc"), limit(1));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return "COM-001";
    }
    const lastNumber = querySnapshot.docs[0].data().purchaseNumber;
    const lastNum = parseInt(lastNumber.split("-")[1]);
    const newNum = (lastNum + 1).toString().padStart(3, '0');
    return `COM-${newNum}`;
  };

  const addPurchase = useCallback(
    async (purchaseData: PurchaseFormValues) => {
      if (!activeCompany) throw new Error("No active company found");

      try {
        await runTransaction(db, async (transaction) => {
            const supplierRef = doc(db, `companies/${activeCompany.id}/suppliers`, purchaseData.supplierId);
            const supplierSnap = await transaction.get(supplierRef);
            if (!supplierSnap.exists()) throw new Error("Supplier not found");

            const supplierName = supplierSnap.data().name;
            const purchaseNumber = await generatePurchaseNumber();

            let total = 0;
            const itemsPromises = purchaseData.items.map(async (item) => {
              const itemRef = getItemRef(activeCompany.id, item.itemId, item.itemType);
              // Use getDoc because we are in a transaction and might not need to re-read if not modifying
              const itemSnap = await getDoc(itemRef);
              if (!itemSnap.exists()) throw new Error(`Ítem no encontrado: ${item.itemId}`);

              total += item.quantity * item.unitCost;
              return {
                ...item,
                itemName: itemSnap.data().name,
              };
            });

            const items = await Promise.all(itemsPromises);

            const newPurchaseRef = doc(getCollection("purchases"));

            const newPurchase: Omit<Purchase, 'id' | 'createdAt'> = {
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
            
            // 1. Update stock if received
            if (purchaseData.status === 'received') {
              await updateStock(transaction, activeCompany.id, items, purchaseData.warehouseId, 'add');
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

            transaction.update(accountRef, {
                currentBalance: increment(-total)
            });

            // 3. Create the purchase document
            transaction.set(newPurchaseRef, { ...newPurchase, createdAt: serverTimestamp() });
        });

         toast({
          title: "¡Éxito!",
          description: "La compra se ha registrado correctamente.",
        });

      } catch (error: any) {
        console.error("Error adding purchase: ", error);
        toast({
          title: "Error al crear la compra",
          description: error.message || "Hubo un problema al guardar los datos.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [activeCompany, toast, getCollection]
  );

  const updatePurchase = useCallback(
    async (purchaseId: string, purchaseData: PurchaseUpdateInput) => {
      if (!activeCompany) throw new Error("No active company found");

      try {
        await runTransaction(db, async (transaction) => {
          const purchaseRef = doc(getCollection("purchases"), purchaseId);
          const purchaseSnap = await transaction.get(purchaseRef);
          if (!purchaseSnap.exists()) throw new Error("Purchase not found.");

          const oldData = purchaseSnap.data() as Purchase;
          const oldStatus = oldData.status;
          const newStatus = purchaseData.status || oldStatus;
          const newWarehouseId = purchaseData.warehouseId || oldData.warehouseId;
          const newTreasuryAccountId = purchaseData.treasuryAccountId || oldData.treasuryAccountId;

          // Revert old transaction
          if (oldStatus === 'received') {
             await updateStock(transaction, activeCompany.id, oldData.items, oldData.warehouseId, 'subtract');
          }
          const oldAccountRef = doc(getCollection("treasury_accounts"), oldData.treasuryAccountId);
          transaction.update(oldAccountRef, { currentBalance: increment(oldData.total) });

          // Find and prepare to update cash flow entry
          const cashFlowQuery = query(getCollection("cash_flow_entries"), where("relatedDocumentId", "==", purchaseId), limit(1));
          const cashFlowSnapshot = await getDocs(cashFlowQuery);
          const cashFlowDoc = cashFlowSnapshot.docs[0];

          // Prepare new data
          const supplierId = purchaseData.supplierId || oldData.supplierId;
          const supplierRef = doc(db, `companies/${activeCompany.id}/suppliers`, supplierId);
          const supplierSnap = await transaction.get(supplierRef);
          if (!supplierSnap.exists()) throw new Error("Supplier not found");
          const supplierName = supplierSnap.data().name;

          let total = 0;
          const items = purchaseData.items ? await Promise.all(purchaseData.items.map(async (item) => {
            const itemRef = getItemRef(activeCompany.id, item.itemId, item.itemType);
            const itemSnap = await getDoc(itemRef);
            if (!itemSnap.exists()) throw new Error(`Ítem no encontrado: ${item.itemId}`);
            total += item.quantity * item.unitCost;
            return { ...item, itemName: itemSnap.data().name };
          })) : oldData.items;

          if (!purchaseData.items) {
            total = oldData.total;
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
            await updateStock(transaction, activeCompany.id, items, newWarehouseId, 'add');
          }
          const newAccountRef = doc(getCollection("treasury_accounts"), newTreasuryAccountId);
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

        toast({
          title: "¡Éxito!",
          description: "La compra se ha actualizado correctamente.",
        });

      } catch (error: any) {
        console.error("Error updating purchase: ", error);
        toast({
          title: "Error al actualizar",
          description: error.message || "Hubo un problema al modificar la compra.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [activeCompany, toast, getCollection]
  );

  const deletePurchase = useCallback(
    async (purchaseId: string) => {
      if (!activeCompany) throw new Error("No active company found");
      try {
        await runTransaction(db, async (transaction) => {
            const purchaseRef = doc(getCollection("purchases"), purchaseId);
            const purchaseSnap = await transaction.get(purchaseRef);
            if (!purchaseSnap.exists()) throw new Error("Compra no encontrada.");

            const purchase = purchaseSnap.data() as Purchase;
            
            // Revert changes
            if (purchase.status === 'received') {
              await updateStock(transaction, activeCompany.id, purchase.items, purchase.warehouseId, 'subtract');
            }
            const accountRef = doc(getCollection("treasury_accounts"), purchase.treasuryAccountId);
            transaction.update(accountRef, { currentBalance: increment(purchase.total) });

            const cashFlowQuery = query(getCollection("cash_flow_entries"), where("relatedDocumentId", "==", purchaseId), limit(1));
            const cashFlowSnapshot = await getDocs(cashFlowQuery);
            if(!cashFlowSnapshot.empty) {
                transaction.delete(cashFlowSnapshot.docs[0].ref);
            }

            transaction.delete(purchaseRef);
        });
        toast({
          title: "Elemento Eliminado",
          description: "La compra ha sido eliminada correctamente.",
        });
      } catch (error: any) {
        console.error("Error deleting purchase: ", error);
        toast({
          title: "Error al eliminar",
          description: error.message || "Hubo un problema al eliminar la compra.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [activeCompany, toast, getCollection]
  );

  return { purchases, loading, error, addPurchase, updatePurchase, deletePurchase };
}
