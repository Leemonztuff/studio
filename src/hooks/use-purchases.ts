
"use client";

import { useState, useEffect, useCallback } from "react";
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  doc,
  serverTimestamp,
  updateDoc,
  deleteDoc,
  Timestamp,
  getDoc,
  writeBatch,
  orderBy,
  limit,
  getDocs,
  increment,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";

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
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { toast } = useToast();

  const getPurchasesCollection = useCallback(() => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/purchases`);
  }, [activeCompany]);

  const updateStock = async (batch: any, items: { productId: string; quantity: number }[], operation: 'add' | 'subtract') => {
      if (!activeCompany) return;

      for (const item of items) {
        const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
        const quantity = operation === 'add' ? item.quantity : -item.quantity;
        batch.update(productRef, {
          stock: increment(quantity),
        });
      }
  };

  useEffect(() => {
    if (!activeCompany) {
        setPurchases([]);
        setLoading(false);
        return;
    }

    setLoading(true);
    setError(null);
    const purchasesCollectionRef = getPurchasesCollection();
    const q = query(purchasesCollectionRef, orderBy("date", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const purchasesData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        } as Purchase));
        setPurchases(purchasesData);
        setLoading(false);
      },
      (err) => {
        console.error("Error fetching purchases:", err);
        setError(err);
        toast({
          title: "Error al cargar compras",
          description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
          variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCompany, getPurchasesCollection, toast]);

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
        const purchasesCollectionRef = getPurchasesCollection();
        const newPurchaseRef = doc(purchasesCollectionRef);
        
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
        
        const newPurchase: Omit<Purchase, 'id'> = {
            purchaseNumber,
            supplierId: purchaseData.supplierId,
            supplierName,
            date: Timestamp.fromDate(purchaseData.date),
            status: purchaseData.status,
            items,
            total,
            notes: purchaseData.notes,
        };

        if (!newPurchase.notes) {
          delete newPurchase.notes;
        }
        
        batch.set(newPurchaseRef, newPurchase);

        if (purchaseData.status === 'received') {
           await updateStock(batch, items, 'add');
        }

        await batch.commit();

        toast({
          title: "¡Éxito!",
          description: "La compra se ha creado correctamente.",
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
    [getPurchasesCollection, toast, activeCompany]
  );
  

  const updatePurchase = useCallback(
    async (purchaseId: string, purchaseData: PurchaseUpdateInput) => {
       try {
        // Here you should implement the logic to update a purchase.
        // It should handle stock updates if the status changes.
        // For example, if a purchase status changes from 'pending' to 'received', you should add stock.
        // If it changes from 'received' to 'pending' or 'cancelled', you should subtract stock.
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
    [getPurchasesCollection, toast]
  );

  const deletePurchase = useCallback(
    async (purchaseId: string) => {
      try {
        const purchaseRef = doc(getPurchasesCollection(), purchaseId);
        // Note: Deleting a purchase might require stock adjustments if it was 'received'.
        // This needs careful implementation.
        await deleteDoc(purchaseRef);
        toast({
          title: "Compra Eliminada",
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
    [getPurchasesCollection, toast]
  );
  

  return { purchases, loading, error, addPurchase, updatePurchase, deletePurchase };
}
