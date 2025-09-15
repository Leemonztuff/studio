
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
  runTransaction,
  orderBy,
  limit,
  getDocs,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";

interface ProformaItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface Proforma {
  id: string;
  clientId: string;
  clientName: string;
  date: Timestamp;
  validUntil?: Timestamp;
  status: "pending" | "completed" | "cancelled";
  items: ProformaItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  notes?: string;
  relatedDeliveryNoteId?: string;
}

export type ProformaFormValues = {
  clientId: string;
  date: Date;
  validUntil?: Date;
  items: {
    productId: string;
    quantity: number;
    unitPrice: number;
  }[];
  notes?: string;
};

export type ProformaUpdateInput = Partial<ProformaFormValues>;

export function useProformas() {
  const { activeCompany } = useCompany();
  const [proformas, setProformas] = useState<Proforma[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { toast } = useToast();

  const getProformasCollection = useCallback(() => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/proforma_invoices`);
  }, [activeCompany]);

  useEffect(() => {
    if (!activeCompany) {
      setProformas([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const proformasCollectionRef = getProformasCollection();
    const q = query(proformasCollectionRef, orderBy("date", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const proformasData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        } as Proforma));
        setProformas(proformasData);
        setLoading(false);
      },
      (err) => {
        console.error("Error fetching proformas:", err);
        setError(err);
        toast({
          title: "Error al cargar facturas proforma",
          description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
          variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCompany, getProformasCollection, toast]);

  const addProforma = useCallback(
    async (proformaData: ProformaFormValues) => {
      if (!activeCompany) throw new Error("No active company found");
      const proformasCollectionRef = getProformasCollection();

      try {
        await runTransaction(db, async (transaction) => {
          if (!proformaData.clientId) throw new Error("Client ID is missing.");
          const clientRef = doc(db, `companies/${activeCompany.id}/clients`, proformaData.clientId);
          const clientSnap = await transaction.get(clientRef);
          if (!clientSnap.exists()) throw new Error("Cliente no encontrado.");
          
          const clientName = clientSnap.data().name;

          let subtotal = 0;
          const itemsPromises = proformaData.items.map(async (item) => {
            const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
            const productSnap = await getDoc(productRef);
            if (!productSnap.exists()) throw new Error(`Producto no encontrado: ${item.productId}`);
            
            subtotal += item.quantity * item.unitPrice;
            return {
              ...item,
              productName: productSnap.data().name,
            };
          });

          const items = await Promise.all(itemsPromises);
          const taxAmount = subtotal * 0.21; // Assuming 21% tax
          const total = subtotal + taxAmount;

          const newProforma: Omit<Proforma, 'id'> = {
            clientId: proformaData.clientId,
            clientName,
            date: Timestamp.fromDate(proformaData.date),
            status: "pending",
            items,
            subtotal,
            taxAmount,
            total,
            notes: proformaData.notes || "",
            ...(proformaData.validUntil && { validUntil: Timestamp.fromDate(proformaData.validUntil) }),
          };

          transaction.set(doc(proformasCollectionRef), newProforma);
        });

        toast({
          title: "¡Éxito!",
          description: "La factura proforma se ha creado correctamente.",
        });

      } catch (error: any) {
        console.error("Error adding proforma:", error);
        toast({
          title: "Error al crear la factura proforma",
          description: error.message || "Hubo un problema al guardar los datos.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [getProformasCollection, toast, activeCompany]
  );
  
  const updateProforma = useCallback(
    async (proformaId: string, proformaData: ProformaUpdateInput) => {
       if (!activeCompany) throw new Error("No active company found");
      const proformaRef = doc(getProformasCollection(), proformaId);

      try {
        await runTransaction(db, async (transaction) => {
            if (!proformaData.clientId) throw new Error("Client ID is missing.");
            const clientRef = doc(db, `companies/${activeCompany.id}/clients`, proformaData.clientId);
            const clientSnap = await transaction.get(clientRef);
            if (!clientSnap.exists()) throw new Error("Cliente no encontrado.");

            const clientName = clientSnap.data().name;

            let subtotal = 0;
            const itemsPromises = proformaData.items!.map(async (item) => {
                const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
                const productSnap = await getDoc(productRef);
                if (!productSnap.exists()) throw new Error(`Producto no encontrado: ${item.productId}`);
                
                subtotal += item.quantity * item.unitPrice;
                return {
                    ...item,
                    productName: productSnap.data().name,
                };
            });

            const items = await Promise.all(itemsPromises);
            const taxAmount = subtotal * 0.21;
            const total = subtotal + taxAmount;

            const updatedData: any = {
                ...proformaData,
                clientName,
                items,
                subtotal,
                taxAmount,
                total,
                date: Timestamp.fromDate(proformaData.date!),
                updatedAt: serverTimestamp()
            };
            
            if (proformaData.validUntil) {
                updatedData.validUntil = Timestamp.fromDate(proformaData.validUntil);
            }

             transaction.update(proformaRef, updatedData);
        });
        
         toast({
            title: "¡Éxito!",
            description: "La factura proforma se ha actualizado correctamente.",
        });

      } catch(error: any) {
         console.error("Error updating proforma:", error);
        toast({
            title: "Error al actualizar",
            description: error.message || "Hubo un problema al modificar la factura proforma.",
            variant: "destructive",
        });
        throw error;
      }
    },
    [getProformasCollection, toast, activeCompany]
  );
  

  const deleteProforma = useCallback(
    async (proformaId: string) => {
      try {
        const proformaRef = doc(getProformasCollection(), proformaId);
        await deleteDoc(proformaRef);
        toast({
          title: "Factura Proforma Eliminada",
          description: "La factura proforma ha sido eliminada correctamente.",
        });
      } catch (error) {
        console.error("Error deleting proforma:", error);
        toast({
          title: "Error al eliminar",
          description: "Hubo un problema al eliminar la factura proforma.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [getProformasCollection, toast]
  );
  
  const getProforma = useCallback(async (proformaId: string): Promise<Proforma | null> => {
    try {
        const proformaRef = doc(getProformasCollection(), proformaId);
        const docSnap = await getDoc(proformaRef);
        if (docSnap.exists()) {
            return { id: docSnap.id, ...docSnap.data() } as Proforma;
        }
        return null;
    } catch (error) {
        console.error("Error getting proforma:", error);
        return null;
    }
  }, [getProformasCollection]);

  return { proformas, loading, error, addProforma, updateProforma, deleteProforma, getProforma };
}
