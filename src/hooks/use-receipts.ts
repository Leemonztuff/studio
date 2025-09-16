
"use client";

import { useCallback } from "react";
import {
  Timestamp,
  doc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  runTransaction,
  serverTimestamp
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";
import type { Proforma } from "./use-proformas";

export interface Receipt {
  id: string;
  receiptNumber: string;
  proformaId: string;
  proformaNumber: string;
  clientId: string;
  clientName: string;
  date: Timestamp;
  amount: number;
  paymentMethod: string;
  notes?: string;
  createdAt: Timestamp;
}


const generateReceiptNumber = async (companyId: string): Promise<string> => {
    const receiptsCollectionRef = collection(db, `companies/${companyId}/receipts`);
    const q = query(receiptsCollectionRef, orderBy("receiptNumber", "desc"), limit(1));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return "RC-00001";
    }
    const lastNumberStr = querySnapshot.docs[0].data().receiptNumber;
    if (!lastNumberStr || !lastNumberStr.includes('-')) return "RC-00001";
    
    const lastNum = parseInt(lastNumberStr.split("-")[1], 10);
    if (isNaN(lastNum)) {
        return "RC-00001";
    }
    const newNum = (lastNum + 1).toString().padStart(5, "0");
    return `RC-${newNum}`;
};


export function useReceipts() {
  const { activeCompany } = useCompany();
  const { toast } = useToast();
  const {
    data: receipts,
    loading,
    error,
    addItem: addReceipt,
  } = useCollection<Receipt>("receipts");

  const createReceiptFromProforma = useCallback(async (proforma: Proforma) => {
    if (!activeCompany) throw new Error("No active company found");
    
    try {
      await runTransaction(db, async (transaction) => {
        const proformaRef = doc(db, `companies/${activeCompany.id}/proforma_invoices`, proforma.id);
        const proformaSnap = await transaction.get(proformaRef);
        if (!proformaSnap.exists()) throw new Error("Proforma not found.");
        if (proformaSnap.data().relatedReceiptId) throw new Error("A receipt already exists for this proforma.");

        const receiptNumber = await generateReceiptNumber(activeCompany.id);
        const receiptsCollectionRef = collection(db, `companies/${activeCompany.id}/receipts`);
        const newReceiptRef = doc(receiptsCollectionRef);

        const newReceiptData: Omit<Receipt, 'id' | 'createdAt'> = {
            receiptNumber,
            proformaId: proforma.id,
            proformaNumber: proforma.proformaNumber,
            clientId: proforma.clientId,
            clientName: proforma.clientName,
            date: serverTimestamp() as Timestamp,
            amount: proforma.total,
            paymentMethod: "Transferencia", // Placeholder, could be part of the "mark as paid" flow
            notes: `Recibo por pago de Factura Proforma N° ${proforma.proformaNumber}`
        };

        transaction.set(newReceiptRef, { ...newReceiptData, createdAt: serverTimestamp() });
        transaction.update(proformaRef, { relatedReceiptId: newReceiptRef.id });
      });

      toast({
        title: "¡Recibo Generado!",
        description: `Se ha creado el recibo para la proforma ${proforma.proformaNumber}.`,
      });

    } catch (error: any) {
       console.error("Error creating receipt: ", error);
       toast({
        title: "Error al generar recibo",
        description: error.message || "Hubo un problema al crear el recibo.",
        variant: "destructive",
      });
      throw error;
    }
  }, [activeCompany, toast]);

  return { receipts, loading, error, createReceiptFromProforma };
}
