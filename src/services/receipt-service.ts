
/**
 * @fileOverview Receipt Service
 *
 * This service centralizes the business logic for creating receipts, which involves
 * multiple transactional database operations like updating invoices, client balances,
 * and treasury accounts.
 */
'use server';

import {
  Timestamp,
  doc,
  collection,
  runTransaction,
  serverTimestamp,
  increment,
  query,
  orderBy,
  limit,
  getDocs
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Receipt, ReceiptFormValues } from "@/hooks/use-receipts";
import type { Invoice } from "@/hooks/use-invoices";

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

/**
 * Creates a new receipt and handles all related financial transactions.
 * @param companyId The ID of the company.
 * @param receiptData The data for the new receipt from the form.
 */
export async function createReceipt(companyId: string, receiptData: ReceiptFormValues): Promise<void> {
    const getCollection = (name: string) => collection(db, `companies/${companyId}/${name}`);

    await runTransaction(db, async (transaction) => {
        const clientRef = doc(getCollection("clients"), receiptData.clientId);
        const clientSnap = await transaction.get(clientRef);
        if (!clientSnap.exists()) throw new Error("Client not found.");
        
        const receiptNumber = await generateReceiptNumber(companyId);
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
}
