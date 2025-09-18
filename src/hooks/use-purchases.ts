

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
import { useCompany } from "@/hooks/use-company.tsx";
import { useToast } from "./use-toast";
import { useCollection } from "./use-collection";
import { receiveStock } from "@/services/inventory-service";
import { createPurchase } from "@/services/purchase-service";


export interface PurchaseItem {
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

  const addPurchase = useCallback(
    async (purchaseData: PurchaseFormValues) => {
      if (!activeCompany) throw new Error("No active company found");

      try {
        await createPurchase(activeCompany.id, purchaseData);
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
    [activeCompany, toast]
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
             // Create a "subtract" operation for receiveStock by passing negative quantity
             const itemsToSubtract = oldData.items.map(i => ({...i, quantity: -i.quantity}));
             await receiveStock(transaction, activeCompany.id, itemsToSubtract, oldData.warehouseId);
          }
          const oldAccountRef = doc(getCollection("treasury_accounts"), oldData.treasuryAccountId);
          transaction.update(oldAccountRef, { currentBalance: increment(oldData.total) });

          // Find and prepare to update cash flow entry
          const cashFlowQuery = query(getCollection("cash_flow_entries"), where("relatedDocumentId", "==", purchaseId), limit(1));
          const cashFlowDocs = await getDocs(cashFlowQuery);
          const cashFlowDoc = cashFlowDocs.docs[0];

          // Prepare new data
          const supplierId = purchaseData.supplierId || oldData.supplierId;
          const supplierRef = doc(db, `companies/${activeCompany.id}/suppliers`, supplierId);
          const supplierSnap = await transaction.get(supplierRef);
          if (!supplierSnap.exists()) throw new Error("Supplier not found");
          const supplierName = supplierSnap.data().name;

          let total = oldData.total;
          let items: PurchaseItem[] = oldData.items;

          if(purchaseData.items) {
            total = 0;
            const itemsPromises = purchaseData.items.map(async (item) => {
                const itemRef = getItemRef(activeCompany.id, item.itemId, item.itemType);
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
            await receiveStock(transaction, activeCompany.id, items, newWarehouseId);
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
              const itemsToSubtract = purchase.items.map(i => ({...i, quantity: -i.quantity}));
              await receiveStock(transaction, activeCompany.id, itemsToSubtract, purchase.warehouseId);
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
