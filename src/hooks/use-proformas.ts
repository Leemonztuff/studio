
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
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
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
  items: ProformaItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  notes?: string;
  validUntil?: Timestamp;
  paymentTerms?: string; // e.g. "50% upfront, 50% on delivery", "Net 30"
  dueDate?: Timestamp;
  isAdvance: boolean; // Indicates if it's an advance payment
  advancePercentage?: number;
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
  } = useCollection<Proforma>("proforma_invoices");

  const createProformaFromOrder = useCallback(async (order: Order) => {
    if (!activeCompany) throw new Error("No active company found");
      try {
        await runTransaction(db, async (transaction) => {
            const orderRef = doc(db, `companies/${activeCompany.id}/orders`, order.id);
            const proformasCollectionRef = collection(db, `companies/${activeCompany.id}/proforma_invoices`);
            const newProformaRef = doc(proformasCollectionRef);
            
            const orderSnap = await transaction.get(orderRef);
            if (!orderSnap.exists()) throw new Error("Order not found");
            if (orderSnap.data().relatedProformaId) throw new Error("This order already has a proforma invoice.");

            const proformaNumber = await generateProformaNumber(activeCompany.id);

            const newProformaData: Omit<Proforma, 'id' | 'createdAt'> = {
                proformaNumber,
                orderId: order.id,
                clientId: order.clientId,
                clientName: order.clientName,
                date: serverTimestamp() as Timestamp,
                items: order.items,
                subtotal: order.subtotal,
                taxAmount: order.taxAmount,
                total: order.total,
                notes: order.notes,
                isAdvance: false, // This is a full proforma
            };
            
            transaction.set(newProformaRef, { ...newProformaData, createdAt: serverTimestamp() });
            // We link the proforma to the order, but don't change order status,
            // allowing a delivery note to be generated later.
            transaction.update(orderRef, { relatedProformaId: newProformaRef.id });
        });

        toast({
          title: "¡Éxito!",
          description: "La factura proforma se ha creado correctamente.",
        });

      } catch (error: any) {
        console.error("Error creating proforma: ", error);
        toast({
          title: "Error al crear la proforma",
          description: error.message || "Hubo un problema al guardar los datos.",
          variant: "destructive",
        });
        throw error;
      }
  }, [activeCompany, toast]);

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

        const newProformaData: Omit<Proforma, 'id'|'createdAt'> = {
          proformaNumber,
          orderId: order.id,
          clientId: order.clientId,
          clientName: order.clientName,
          date: serverTimestamp() as Timestamp,
          items: [], // Advance proformas don't list items, just the concept
          subtotal: advanceSubtotal,
          taxAmount: advanceTax,
          total: advanceTotal,
          notes: `Anticipo del pedido ${order.orderNumber}.`,
          paymentTerms: `Anticipo del ${advancePercentage ? advancePercentage.toFixed(2) : ((advanceTotal/order.total)*100).toFixed(2)}%`,
          isAdvance: true,
          advancePercentage,
        };

        transaction.set(newProformaRef, { ...newProformaData, createdAt: serverTimestamp() });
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

  return { proformas, loading, error, createProformaFromOrder, createAdvanceProformaFromOrder, deleteProforma, getProforma };
}
