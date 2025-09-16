
"use client";

import { useCallback } from "react";
import {
  Timestamp,
  doc,
  getDoc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";

interface ProformaItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface Proforma {
  id: string;
  proformaNumber: string;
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
  paymentTerms?: string; // e.g. "50% upfront, 50% on delivery", "Net 30"
  dueDate?: Timestamp;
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
  paymentTerms?: string;
  dueDate?: Date;
};


export const generateProformaNumber = async (companyId: string): Promise<string> => {
    const proformasCollectionRef = collection(db, `companies/${companyId}/proforma_invoices`);
    const q = query(proformasCollectionRef, orderBy("proformaNumber", "desc"), limit(1));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return "PF-00001";
    }
    const lastNumberStr = querySnapshot.docs[0].data().proformaNumber;
    if (!lastNumberStr || !lastNumberStr.includes('-')) return "PF-00001";
    
    const lastNum = parseInt(lastNumberStr.split("-")[1], 10);
    if (isNaN(lastNum)) {
        return "PF-00001";
    }
    const newNum = (lastNum + 1).toString().padStart(5, "0");
    return `PF-${newNum}`;
};

export function useProformas() {
  const { activeCompany } = useCompany();
  const { toast } = useToast();
  const {
    data: proformas,
    loading,
    error,
    addItem: addProformaDoc,
    deleteItem: deleteProforma,
  } = useCollection<Proforma>("proforma_invoices");

  const addProforma = useCallback(async (proformaData: ProformaFormValues) => {
    if (!activeCompany) throw new Error("No active company found");
      try {
        if (!proformaData.clientId) throw new Error("Client ID is missing.");
        const clientRef = doc(db, `companies/${activeCompany.id}/clients`, proformaData.clientId);
        const clientSnap = await getDoc(clientRef);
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
        const taxAmount = subtotal * 0.21;
        const total = subtotal + taxAmount;

        const proformaNumber = await generateProformaNumber(activeCompany.id);
        const newProforma: Omit<Proforma, 'id' | 'createdAt'> = {
          proformaNumber,
          clientId: proformaData.clientId,
          clientName,
          date: Timestamp.fromDate(proformaData.date),
          status: "pending",
          items,
          subtotal,
          taxAmount,
          total,
          notes: proformaData.notes,
          validUntil: proformaData.validUntil ? Timestamp.fromDate(proformaData.validUntil) : undefined,
          paymentTerms: proformaData.paymentTerms,
          dueDate: proformaData.dueDate ? Timestamp.fromDate(proformaData.dueDate) : undefined,
        };
        
        await addProformaDoc(newProforma as any);
        toast({
          title: "¡Éxito!",
          description: "La factura proforma se ha creado correctamente.",
        });

      } catch (error: any) {
        console.error("Error adding proforma: ", error);
        toast({
          title: "Error al crear la proforma",
          description: error.message || "Hubo un problema al guardar los datos.",
          variant: "destructive",
        });
        throw error;
      }
  }, [activeCompany, toast, addProformaDoc]);

  const getProforma = useCallback(
    async (proformaId: string): Promise<Proforma | null> => {
      if (!activeCompany) return null;
      try {
        const proformaRef = doc(
          db,
          `companies/${activeCompany.id}/proforma_invoices`,
          proformaId
        );
        const docSnap = await getDoc(proformaRef);
        if (docSnap.exists()) {
          return { id: docSnap.id, ...docSnap.data() } as Proforma;
        }
        return null;
      } catch (error) {
        console.error("Error getting proforma:", error);
        return null;
      }
    },
    [activeCompany]
  );

  return { proformas, loading, error, addProforma, deleteProforma, getProforma };
}
