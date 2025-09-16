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
  productId: string;
  productName: string;
  quantity: number;
  unitCost: number;
}

export interface Purchase {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  date: Timestamp;
  status: "pending" | "received" | "cancelled";
  items: PurchaseItem[];
  total: number;
  notes?: string;
}

export type PurchaseFormValues = {
  supplierId: string;
  date: Date;
  items: {
    productId: string;
    quantity: number;
    unitCost: number;
  }[];
  status: Purchase['status'];
  notes?: string;
};

export type PurchaseUpdateInput = Partial<PurchaseFormValues>;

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
    items: { productId: string; quantity: number }[],
    operation: 'add' | 'subtract'
  ) => {
    if (!activeCompany) return;

    const productRefs = items.map(item =>
      doc(db, `companies/${activeCompany.id}/products`, item.productId)
    );

    const productSnaps = 'get' in transactionOrBatch
      ? await Promise.all(productRefs.map(ref => transactionOrBatch.get(ref)))
      : await Promise.all(productRefs.map(ref => getDoc(ref)));

    productSnaps.forEach((productSnap, index) => {
      if (productSnap.exists() && productSnap.data().stockTracking) {
        const item = items[index];
        const quantity = operation === 'add' ? item.quantity : -item.quantity;
        transactionOrBatch.update(productSnap.ref, {
          stock: increment(quantity),
        });
      }
    });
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
        const batch = writeBatch(db);
        const supplierRef = doc(db, `companies/${activeCompany.id}/suppliers`, purchaseData.supplierId);
        const supplierSnap = await getDoc(supplierRef);
        if (!supplierSnap.exists()) throw new Error("Supplier not found");

        const supplierName = supplierSnap.data().name;
        const purchaseNumber = await generatePurchaseNumber();

        let total = 0;
        const itemsPromises = purchaseData.items.map(async (item) => {
          const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
          const productSnap = await getDoc(productRef);
          if (!productSnap.exists()) throw new Error(`Product ${item.productId} not found`);

          const productData = productSnap.data();
          total += item.quantity * item.unitCost;
          return {
            ...item,
            productName: productData.name,
          };
        });

        const items = await Promise.all(itemsPromises);

        const newPurchase: Omit<Purchase, 'id' | 'createdAt'> = {
          purchaseNumber,
          supplierId: purchaseData.supplierId,
          supplierName,
          date: Timestamp.fromDate(purchaseData.date),
          status: purchaseData.status,
          items,
          total,
          notes: purchaseData.notes,
        };
        
        if (purchaseData.status === 'received') {
          await updateStock(batch, items, 'add');
        }
        
        await addItem(newPurchase as any); // useCollection will add createdAt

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
    [addItem, activeCompany, toast]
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

          const supplierId = purchaseData.supplierId || oldData.supplierId;
          const supplierRef = doc(db, `companies/${activeCompany.id}/suppliers`, supplierId);
          const supplierSnap = await transaction.get(supplierRef);
          if (!supplierSnap.exists()) throw new Error("Supplier not found");
          const supplierName = supplierSnap.data().name;

          let total = 0;
          const items = purchaseData.items ? await Promise.all(purchaseData.items.map(async (item) => {
            const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
            const productSnap = await getDoc(productRef);
            if (!productSnap.exists()) throw new Error(`Product ${item.productId} not found`);
            total += item.quantity * item.unitCost;
            return { ...item, productName: productSnap.data().name };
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

          if (oldStatus !== 'received' && newStatus === 'received') {
            await updateStock(transaction, items, 'add');
          } else if (oldStatus === 'received' && newStatus !== 'received') {
            await updateStock(transaction, oldData.items, 'subtract');
          }

          await updateItem(purchaseId, updateData);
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
    [updateItem, activeCompany, toast, getPurchasesCollection]
  );

  const deletePurchase = useCallback(
    async (purchaseId: string) => {
      try {
        const batch = writeBatch(db);
        const purchaseRef = doc(getPurchasesCollection(), purchaseId);
        const purchaseSnap = await getDoc(purchaseRef);
        if (!purchaseSnap.exists()) throw new Error("Compra no encontrada.");

        const purchase = purchaseSnap.data() as Purchase;
        if (purchase.status === 'received') {
          await updateStock(batch, purchase.items, 'subtract');
        }

        await deleteItem(purchaseId);
        await batch.commit();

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
    [deleteItem, activeCompany, toast, getPurchasesCollection]
  );

  return { purchases, loading, addPurchase, updatePurchase, deletePurchase };
}
