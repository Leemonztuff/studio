
"use client";

import { useCallback } from "react";
import {
  Timestamp,
  doc,
  getDoc,
  writeBatch,
  increment,
  runTransaction,
  Transaction,
  WriteBatch,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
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
  date: Timestamp;
  status: "pending" | "received" | "cancelled";
  items: PurchaseItem[];
  total: number;
  notes?: string;
}

export type PurchaseFormValues = {
  supplierId: string;
  warehouseId: string;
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
    addItem,
    updateItem,
    deleteItem,
  } = useCollection<Purchase>("purchases");
  const { toast } = useToast();

  const getPurchasesCollection = useCallback(() => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/purchases`);
  }, [activeCompany]);

  const updateStock = async (
    transactionOrBatch: Transaction | WriteBatch,
    items: { itemId: string; itemType: 'product' | 'supply', quantity: number }[],
    warehouseId: string,
    operation: 'add' | 'subtract'
  ) => {
    if (!activeCompany) return;

    for (const item of items) {
        const itemRef = getItemRef(activeCompany.id, item.itemId, item.itemType);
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
    const purchasesCollectionRef = getPurchasesCollection();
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
              const itemSnap = await getDoc(itemRef);
              if (!itemSnap.exists()) throw new Error(`Ítem no encontrado: ${item.itemId}`);

              total += item.quantity * item.unitCost;
              return {
                ...item,
                itemName: itemSnap.data().name,
              };
            });

            const items = await Promise.all(itemsPromises);

            const newPurchase: Omit<Purchase, 'id' | 'createdAt'> = {
              purchaseNumber,
              supplierId: purchaseData.supplierId,
              supplierName,
              warehouseId: purchaseData.warehouseId,
              date: Timestamp.fromDate(purchaseData.date),
              status: purchaseData.status,
              items,
              total,
              notes: purchaseData.notes || '',
            };
            
            if (purchaseData.status === 'received') {
              await updateStock(transaction, items, purchaseData.warehouseId, 'add');
            }
            
            const newPurchaseRef = doc(getPurchasesCollection());
            transaction.set(newPurchaseRef, { ...newPurchase, createdAt: Timestamp.now() });
        });

         toast({
          title: "¡Éxito!",
          description: "La compra se ha registrado correctamente.",
        });

      } catch (error) {
        console.error("Error adding purchase: ", error);
        toast({
          title: "Error al crear la compra",
          description: "Hubo un problema al guardar los datos.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [activeCompany, toast, getPurchasesCollection]
  );

  const updatePurchase = useCallback(
    async (purchaseId: string, purchaseData: PurchaseUpdateInput) => {
      if (!activeCompany) throw new Error("No active company found");

      try {
        await runTransaction(db, async (transaction) => {
          const purchaseRef = doc(getPurchasesCollection(), purchaseId);
          const purchaseSnap = await transaction.get(purchaseRef);
          if (!purchaseSnap.exists()) throw new Error("Purchase not found.");

          const oldData = purchaseSnap.data() as Purchase;
          const oldStatus = oldData.status;
          const newStatus = purchaseData.status || oldStatus;
          const newWarehouseId = purchaseData.warehouseId || oldData.warehouseId;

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
          
          if (purchaseData.notes === undefined) {
            updateData.notes = oldData.notes || '';
          } else {
            updateData.notes = purchaseData.notes;
          }


          if (oldStatus === 'received') {
             await updateStock(transaction, oldData.items, oldData.warehouseId, 'subtract');
          }
          if (newStatus === 'received') {
            await updateStock(transaction, items, newWarehouseId, 'add');
          }

          transaction.update(purchaseRef, updateData);
        });

        toast({
          title: "¡Éxito!",
          description: "La compra se ha actualizado correctamente.",
        });

      } catch (error) {
        console.error("Error updating purchase: ", error);
        toast({
          title: "Error al actualizar",
          description: "Hubo un problema al modificar la compra.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [activeCompany, toast, getPurchasesCollection]
  );

  const deletePurchase = useCallback(
    async (purchaseId: string) => {
      try {
        await runTransaction(db, async (transaction) => {
            const purchaseRef = doc(getPurchasesCollection(), purchaseId);
            const purchaseSnap = await transaction.get(purchaseRef);
            if (!purchaseSnap.exists()) throw new Error("Compra no encontrada.");

            const purchase = purchaseSnap.data() as Purchase;
            if (purchase.status === 'received') {
              await updateStock(transaction, purchase.items, purchase.warehouseId, 'subtract');
            }

            transaction.delete(purchaseRef);
        });
        toast({
          title: "Elemento Eliminado",
          description: "La compra ha sido eliminada correctamente.",
        });
      } catch (error) {
        console.error("Error deleting purchase: ", error);
        toast({
          title: "Error al eliminar",
          description: "Hubo un problema al eliminar la compra.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [activeCompany, toast, getPurchasesCollection]
  );

  return { purchases, loading, addPurchase, updatePurchase, deletePurchase };
}
