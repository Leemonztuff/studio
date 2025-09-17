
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
  serverTimestamp,
  increment,
  where,
  getDoc
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";
import type { Invoice } from "./use-invoices";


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
  } = useCollection<Receipt>("receipts");

  const getCollection = useCallback((collectionName: string) => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/${collectionName}`);
  }, [activeCompany]);


  const createReceipt = useCallback(async (receiptData: ReceiptFormValues) => {
    if (!activeCompany) throw new Error("No active company found");
    
    try {
      await runTransaction(db, async (transaction) => {
        const clientRef = doc(getCollection("clients"), receiptData.clientId);
        const clientSnap = await transaction.get(clientRef);
        if (!clientSnap.exists()) throw new Error("Client not found.");
        
        const receiptNumber = await generateReceiptNumber(activeCompany.id);
        const newReceiptRef = doc(getCollection("receipts"));

        const newReceipt: Omit<Receipt, 'id'> = {
            receiptNumber,
            clientId: receiptData.clientId,
            clientName: clientSnap.data().name,
            treasuryAccountId: receiptData.treasuryAccountId,
            date: Timestamp.fromDate(receiptData.date),
            amount: receiptData.amount,
            imputations: receiptData.imputations,
            notes: receiptData.notes || '',
            createdAt: serverTimestamp() as Timestamp,
        };

        // 1. Create Receipt
        transaction.set(newReceiptRef, newReceipt);

        // 2. Update Invoices
        for (const imputation of receiptData.imputations) {
            const invoiceRef = doc(getCollection("invoices"), imputation.invoiceId);
            const invoiceSnap = await transaction.get(invoiceRef);
            if (!invoiceSnap.exists()) throw new Error(`Invoice ${imputation.invoiceId} not found.`);

            const invoiceData = invoiceSnap.data() as Invoice;
            const newTotalPaid = (invoiceData.totalPaid || 0) + imputation.amount;
            const newPendingAmount = invoiceData.total - newTotalPaid;
            
            let newStatus: Invoice['status'] = 'partially_paid';
            if (newPendingAmount <= 0.01) { // Threshold for float comparison
                newStatus = 'paid';
            }

            transaction.update(invoiceRef, {
                totalPaid: newTotalPaid,
                pendingAmount: newPendingAmount,
                status: newStatus
            });
        }

        // 3. Update Client Balance
        transaction.update(clientRef, {
            balance: increment(receiptData.amount) // Positive balance for client is credit
        });

        // 4. Create Cash Flow Entry
        const cashFlowRef = doc(getCollection("cash_flow_entries"));
        transaction.set(cashFlowRef, {
            date: Timestamp.fromDate(receiptData.date),
            type: "income",
            amount: receiptData.amount,
            treasuryAccountId: receiptData.treasuryAccountId,
            description: `Cobro a ${clientSnap.data().name} (Recibo ${receiptNumber})`,
            relatedDocumentId: newReceiptRef.id,
            relatedDocumentType: "receipt",
            createdAt: serverTimestamp(),
        });

        // 5. Update Treasury Account Balance
        const accountRef = doc(getCollection("treasury_accounts"), receiptData.treasuryAccountId);
        transaction.update(accountRef, {
            currentBalance: increment(receiptData.amount)
        });

      });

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
  }, [activeCompany, toast, getCollection]);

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

  return { receipts, loading, error, createReceipt, getReceipt };
}
