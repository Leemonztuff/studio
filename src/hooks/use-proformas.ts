
"use client";

import { useState, useEffect, useCallback } from "react";
import {
  collection,
  onSnapshot,
  query,
  doc,
  deleteDoc,
  Timestamp,
  orderBy,
  getDoc,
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
  status: "pending" | "completed" | "cancelled"; 
  items: ProformaItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  notes?: string;
  validUntil?: Timestamp;
}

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
        console.error("Error deleting proforma: ", error);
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

  return { proformas, loading, error, deleteProforma, getProforma };
}
