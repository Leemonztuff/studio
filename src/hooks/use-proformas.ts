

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
  runTransaction,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company.tsx";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";
import { Order } from "./use-orders";

interface ProformaItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface Proforma {
  id: string;
  proformaNumber: string;
  orderId: string;
  clientId: string;
  clientName: string;
  date: Timestamp;
  status: 'pending' | 'paid' | 'cancelled';
  items: ProformaItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  notes?: string;
  validUntil?: Timestamp;
  paymentTerms?: string; 
  dueDate?: Timestamp;
  isAdvance: boolean; 
  advancePercentage?: number;
  relatedReceiptId?: string;
}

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
    deleteItem: deleteProforma,
    updateItem,
  } = useCollection<Proforma>("proforma_invoices");

  const getProformasCollection = useCallback(() => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/proforma_invoices`);
  }, [activeCompany]);

  const createAdvanceProformaFromOrder = useCallback(async (
    order: Order,
    advance: { type: 'percentage'; value: number } | { type: 'fixed'; value: number }
  ) => {
    if (!activeCompany) throw new Error("No active company found");
    try {
      await runTransaction(db, async (transaction) => {
        const orderRef = doc(db, `companies/${activeCompany.id}/orders`, order.id);
        const orderSnap = await transaction.get(orderRef);
        if (!orderSnap.exists()) throw new Error("Order not found");

        let advanceTotal: number;
        let advancePercentage: number | undefined;

        if (advance.type === 'percentage') {
          advancePercentage = advance.value;
          advanceTotal = order.total * (advance.value / 100);
        } else {
          advanceTotal = advance.value;
        }

        if (advanceTotal > order.total) {
          throw new Error("El monto del anticipo no puede ser mayor al total del pedido.");
        }

        const advanceSubtotal = advanceTotal / (1 + (order.taxAmount / order.subtotal));
        const advanceTax = advanceTotal - advanceSubtotal;

        const proformaNumber = await generateProformaNumber(activeCompany.id);
        const proformasCollectionRef = collection(db, `companies/${activeCompany.id}/proforma_invoices`);
        const newProformaRef = doc(proformasCollectionRef);

        const newProformaData: Omit<Proforma, 'id'|'createdAt'|'status'|'paymentTerms'|'dueDate'|'relatedReceiptId'> = {
          proformaNumber,
          orderId: order.id,
          clientId: order.clientId,
          clientName: order.clientName,
          date: serverTimestamp() as Timestamp,
          items: [], 
          subtotal: advanceSubtotal,
          taxAmount: advanceTax,
          total: advanceTotal,
          notes: `Anticipo del pedido ${order.orderNumber}.`,
          isAdvance: true,
          advancePercentage,
        };

        transaction.set(newProformaRef, { ...newProformaData, status: 'pending', createdAt: serverTimestamp() });
        transaction.update(orderRef, {
          proformaIds: [...(orderSnap.data().proformaIds || []), newProformaRef.id]
        });
      });

      toast({
        title: "¡Proforma de Anticipo Creada!",
        description: `Se ha generado una proforma por el anticipo del pedido ${order.orderNumber}.`,
      });

    } catch (error: any) {
      console.error("Error creating advance proforma: ", error);
      toast({
        title: "Error al crear anticipo",
        description: error.message || "Hubo un problema al procesar la solicitud.",
        variant: "destructive",
      });
      throw error;
    }
  }, [activeCompany, toast]);

  const updateProformaStatus = useCallback(async (proformaId: string, status: Proforma['status']) => {
      await updateItem(proformaId, { status });
  }, [updateItem]);


  const getProforma = useCallback(
    async (proformaId: string): Promise<Proforma | null> => {
      if (!activeCompany) return null;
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
    },
    [activeCompany, getProformasCollection]
  );

  return { proformas, loading, error, createAdvanceProformaFromOrder, getProforma, deleteProforma, updateProformaStatus };
}
