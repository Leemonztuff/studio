
"use client";

import { useCallback } from "react";
import {
  Timestamp,
  doc,
  collection,
  query,
  getDoc
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";
import { createReceipt as createReceiptService } from "@/services/receipt-service";
import type { Proforma } from "./use-proformas";


export interface Imputation {
    invoiceId: string;
    amount: number;
}

export interface Receipt {
  id: string;
  receiptNumber: string;
  clientId: string;
  clientName: string;
  treasuryAccountId: string;
  date: Timestamp;
  amount: number;
  imputations: Imputation[];
  notes?: string;
  createdAt: Timestamp;
}

export type ReceiptFormValues = {
  clientId: string;
  treasuryAccountId: string;
  date: Date;
  amount: number;
  imputations: Imputation[];
  notes?: string;
};


export function useReceipts() {
  const { activeCompany } = useCompany();
  const { toast } = useToast();
  const {
    data: receipts,
    loading,
    error,
  } = useCollection<Receipt>("receipts");

  const getCollection = useCallback((collectionName: string) => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/${collectionName}`);
  }, [activeCompany]);


  const createReceipt = useCallback(async (receiptData: ReceiptFormValues) => {
    if (!activeCompany) throw new Error("No active company found");
    
    try {
      await createReceiptService(activeCompany.id, receiptData);

      toast({
        title: "¡Cobro Registrado!",
        description: `Se ha creado el recibo y actualizado la cuenta corriente.`,
      });

    } catch (error: any) {
       console.error("Error creating receipt: ", error);
       toast({
        title: "Error al registrar el cobro",
        description: error.message || "Hubo un problema al crear el recibo.",
        variant: "destructive",
      });
      throw error;
    }
  }, [activeCompany, toast]);

  const createReceiptFromProforma = useCallback(async (proforma: Proforma) => {
    if (!activeCompany) throw new Error("No active company found");

    const receiptData: ReceiptFormValues = {
      clientId: proforma.clientId,
      treasuryAccountId: '', // User will select this in a future form
      date: new Date(),
      amount: proforma.total,
      imputations: [], // This would need to be mapped if proforma is linked to invoices
      notes: `Cobro total de Factura Proforma N° ${proforma.proformaNumber}`
    };

    // NOTE: This flow is incomplete. A real implementation would need a form
    // to select the treasury account and to which invoices (if any) this payment applies.
    // For now, we call the main service which would handle the transaction.
    // This is a placeholder for a more complex UI flow.
    try {
      // For now, we can't complete this action without a treasury account.
      // We simulate what would happen.
      // await createReceiptService(activeCompany.id, receiptData);
       toast({
        title: "Funcionalidad en Desarrollo",
        description: "La creación de recibos desde proformas requiere seleccionar una cuenta de destino.",
      });
    } catch(e) {
      // handle error
    }
  }, [activeCompany, toast]);

  const getReceipt = useCallback(async (receiptId: string): Promise<Receipt | null> => {
    if (!activeCompany) return null;
    try {
      const receiptRef = doc(getCollection("receipts"), receiptId);
      const docSnap = await getDoc(receiptRef);
      return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } as Receipt : null;
    } catch(e) {
      console.error(e);
      return null;
    }
  }, [activeCompany, getCollection]);

  return { receipts, loading, error, createReceipt, getReceipt, createReceiptFromProforma };
}
