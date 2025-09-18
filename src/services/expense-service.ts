/**
 * @fileOverview Expense Service
 *
 * This service centralizes all business logic related to creating, updating,
 * and deleting expenses to ensure atomic and consistent database operations.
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
  where,
  getDocs,
  limit
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Expense, ExpenseUpdateInput } from "@/hooks/use-expenses";

const getCompanyCollection = (companyId: string, collectionName: string) => {
  return collection(db, `companies/${companyId}/${collectionName}`);
};

/**
 * Creates a new expense and handles all related financial transactions.
 * @param companyId The ID of the company.
 * @param expenseData The data for the new expense from the form.
 */
export async function createExpense(expenseData: Omit<Expense, 'id' | 'createdAt' | 'date'> & { date: Date }): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const expensesCollection = getCompanyCollection(expenseData.companyId, "expenses");
    const newExpenseRef = doc(expensesCollection);

    // 1. Create the expense document
    const newExpense = {
      ...expenseData,
      date: Timestamp.fromDate(expenseData.date),
      createdAt: serverTimestamp()
    };
    transaction.set(newExpenseRef, newExpense);
    
    // 2. Create the cash flow entry
    const cashFlowCollection = getCompanyCollection(expenseData.companyId, "cash_flow_entries");
    const newCashFlowRef = doc(cashFlowCollection);
    const cashFlowEntry = {
      date: Timestamp.fromDate(expenseData.date),
      type: "expense" as const,
      amount: expenseData.amount,
      treasuryAccountId: expenseData.treasuryAccountId,
      description: `Gasto: ${expenseData.description}`,
      relatedDocumentId: newExpenseRef.id,
      relatedDocumentType: "expense",
      createdAt: serverTimestamp(),
    };
    transaction.set(newCashFlowRef, cashFlowEntry);

    // 3. Update the treasury account balance
    const accountRef = doc(getCompanyCollection(expenseData.companyId, "treasury_accounts"), expenseData.treasuryAccountId);
    transaction.update(accountRef, {
      currentBalance: increment(-expenseData.amount)
    });
  });
}


/**
 * Updates an existing expense and adjusts all related financial transactions.
 * @param companyId The ID of the company.
 * @param expenseId The ID of the expense to update.
 * @param expenseData The new data for the expense.
 */
export async function updateExpense(expenseId: string, expenseData: ExpenseUpdateInput): Promise<void> {
    const companyId = (expenseData as any).companyId; // Assuming companyId is passed in data
    await runTransaction(db, async (transaction) => {
      const expenseRef = doc(getCompanyCollection(companyId, "expenses"), expenseId);
      const expenseSnap = await transaction.get(expenseRef);
      if (!expenseSnap.exists()) throw new Error("Gasto no encontrado.");
      
      const oldData = expenseSnap.data() as Expense;
      
      // Find the related cash flow entry to update/delete it
      const cashFlowQuery = query(getCompanyCollection(companyId, "cash_flow_entries"), where("relatedDocumentId", "==", expenseId), limit(1));
      const cashFlowSnapshot = await getDocs(cashFlowQuery);
      const cashFlowDoc = cashFlowSnapshot.docs[0];

      // 1. Revert old balance change
      const oldAccountRef = doc(getCompanyCollection(companyId, "treasury_accounts"), oldData.treasuryAccountId);
      transaction.update(oldAccountRef, { currentBalance: increment(oldData.amount) });

      // 2. Update Expense
      const updateData: any = { ...expenseData };
      if (expenseData.date) {
        updateData.date = Timestamp.fromDate(expenseData.date);
      }
      transaction.update(expenseRef, updateData);

      // 3. Apply new balance change
      const newAmount = expenseData.amount ?? oldData.amount;
      const newAccountId = expenseData.treasuryAccountId ?? oldData.treasuryAccountId;
      const newAccountRef = doc(getCompanyCollection(companyId, "treasury_accounts"), newAccountId);
      transaction.update(newAccountRef, { currentBalance: increment(-newAmount) });
      
      // 4. Update cash flow entry
      if (cashFlowDoc) {
        const newDescription = expenseData.description ? `Gasto: ${expenseData.description}` : `Gasto: ${oldData.description}`;
        transaction.update(cashFlowDoc.ref, {
            date: updateData.date || oldData.date,
            amount: newAmount,
            treasuryAccountId: newAccountId,
            description: newDescription,
        });
      }
    });
}

/**
 * Deletes an expense and reverts all related financial transactions.
 * @param companyId The ID of the company.
 * @param expenseId The ID of the expense to delete.
 */
export async function deleteExpense(expenseId: string): Promise<void> {
    const companyId = (await getDoc(doc(db, "expenses", expenseId))).data()?.companyId;
    if (!companyId) throw new Error("Could not determine company for expense.");

    await runTransaction(db, async (transaction) => {
    const expenseRef = doc(getCompanyCollection(companyId, "expenses"), expenseId);
    const expenseSnap = await transaction.get(expenseRef);
    if (!expenseSnap.exists()) throw new Error("Gasto no encontrado.");
    
    const expenseData = expenseSnap.data() as Expense;

    // 1. Revert balance change
    const accountRef = doc(getCompanyCollection(companyId, "treasury_accounts"), expenseData.treasuryAccountId);
    transaction.update(accountRef, { currentBalance: increment(expenseData.amount) });

    // 2. Delete related cash flow entry
    const cashFlowQuery = query(getCompanyCollection(companyId, "cash_flow_entries"), where("relatedDocumentId", "==", expenseId), limit(1));
    const cashFlowSnapshot = await getDocs(cashFlowQuery);
    if(!cashFlowSnapshot.empty) {
        transaction.delete(cashFlowSnapshot.docs[0].ref);
    }

    // 3. Delete expense
    transaction.delete(expenseRef);
  });
}
