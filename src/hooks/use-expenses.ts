
"use client";

import { useCallback } from "react";
import { Timestamp, serverTimestamp, runTransaction, doc, collection, increment, query, where, getDocs } from "firebase/firestore";
import { useCollection } from "./use-collection";
import { db } from "@/lib/firebase";
import { useCompany } from "./use-company";
import { useToast } from "./use-toast";

export interface Expense {
  id: string;
  date: Timestamp;
  description: string;
  amount: number;
  category: string;
  paymentMethod: "cash" | "bank_transfer" | "credit_card" | "other";
  treasuryAccountId: string;
  notes?: string;
  createdAt: Timestamp;
}

export type ExpenseFormValues = {
  date: Date;
  description: string;
  amount: number;
  category: string;
  treasuryAccountId: string;
  paymentMethod: Expense['paymentMethod'];
  notes?: string;
};

export type ExpenseUpdateInput = Partial<ExpenseFormValues>;

export function useExpenses() {
  const { activeCompany } = useCompany();
  const { toast } = useToast();
  const {
    data: expenses,
    loading,
    addItem,
    updateItem,
    deleteItem,
  } = useCollection<Expense>("expenses");

  const getCollection = useCallback((collectionName: string) => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/${collectionName}`);
  }, [activeCompany]);


  const addExpense = useCallback(async (expenseData: ExpenseFormValues) => {
      if (!activeCompany) throw new Error("No active company found");
      
      try {
        await runTransaction(db, async (transaction) => {
          const newExpenseRef = doc(getCollection("expenses"));

          // 1. Create the expense document
          const newExpense = {
            ...expenseData,
            date: Timestamp.fromDate(expenseData.date),
            createdAt: serverTimestamp()
          };
          transaction.set(newExpenseRef, newExpense);
          
          // 2. Create the cash flow entry
          const newCashFlowRef = doc(getCollection("cash_flow_entries"));
          const cashFlowEntry = {
            date: Timestamp.fromDate(expenseData.date),
            type: "expense",
            amount: expenseData.amount,
            treasuryAccountId: expenseData.treasuryAccountId,
            description: `Gasto: ${expenseData.description}`,
            relatedDocumentId: newExpenseRef.id,
            relatedDocumentType: "expense",
            createdAt: serverTimestamp(),
          };
          transaction.set(newCashFlowRef, cashFlowEntry);

          // 3. Update the treasury account balance
          const accountRef = doc(getCollection("treasury_accounts"), expenseData.treasuryAccountId);
          transaction.update(accountRef, {
            currentBalance: increment(-expenseData.amount)
          });
        });

        toast({
          title: "Gasto Registrado",
          description: "El gasto y el movimiento de caja han sido registrados.",
        });

      } catch (error: any) {
        console.error("Error adding expense: ", error);
        toast({
          title: "Error al Registrar",
          description: error.message || "No se pudo registrar el gasto.",
          variant: "destructive",
        });
        throw error;
      }
    }, [activeCompany, getCollection, toast]);

  const updateExpense = useCallback(async (expenseId: string, expenseData: ExpenseUpdateInput) => {
      if (!activeCompany) throw new Error("No active company found");

      try {
        await runTransaction(db, async (transaction) => {
          const expenseRef = doc(getCollection("expenses"), expenseId);
          const expenseSnap = await transaction.get(expenseRef);
          if (!expenseSnap.exists()) throw new Error("Gasto no encontrado.");
          
          const oldData = expenseSnap.data() as Expense;
          
          // Find the related cash flow entry to update/delete it
          const cashFlowQuery = query(getCollection("cash_flow_entries"), where("relatedDocumentId", "==", expenseId), limit(1));
          const cashFlowSnapshot = await getDocs(cashFlowQuery);
          const cashFlowDoc = cashFlowSnapshot.docs[0];

          // 1. Revert old balance change
          const oldAccountRef = doc(getCollection("treasury_accounts"), oldData.treasuryAccountId);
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
          const newAccountRef = doc(getCollection("treasury_accounts"), newAccountId);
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

        toast({
          title: "Gasto Actualizado",
          description: "El gasto y el movimiento de caja han sido actualizados.",
        });

      } catch (error: any) {
        console.error("Error updating expense: ", error);
        toast({
          title: "Error al Actualizar",
          description: error.message || "No se pudo actualizar el gasto.",
          variant: "destructive",
        });
        throw error;
      }
    }, [activeCompany, getCollection, toast]);

  const deleteExpense = useCallback(async (expenseId: string) => {
    if (!activeCompany) throw new Error("No active company found");
    try {
      await runTransaction(db, async (transaction) => {
        const expenseRef = doc(getCollection("expenses"), expenseId);
        const expenseSnap = await transaction.get(expenseRef);
        if (!expenseSnap.exists()) throw new Error("Gasto no encontrado.");
        
        const expenseData = expenseSnap.data() as Expense;

        // 1. Revert balance change
        const accountRef = doc(getCollection("treasury_accounts"), expenseData.treasuryAccountId);
        transaction.update(accountRef, { currentBalance: increment(expenseData.amount) });

        // 2. Delete related cash flow entry
        const cashFlowQuery = query(getCollection("cash_flow_entries"), where("relatedDocumentId", "==", expenseId), limit(1));
        const cashFlowSnapshot = await getDocs(cashFlowQuery);
        if(!cashFlowSnapshot.empty) {
            transaction.delete(cashFlowSnapshot.docs[0].ref);
        }

        // 3. Delete expense
        transaction.delete(expenseRef);
      });

      toast({
        title: "Gasto Eliminado",
        description: "El gasto y el movimiento de caja asociado han sido eliminados.",
      });

    } catch (error: any) {
        console.error("Error deleting expense: ", error);
        toast({
          title: "Error al Eliminar",
          description: error.message || "No se pudo eliminar el gasto.",
          variant: "destructive",
        });
        throw error;
    }
  }, [activeCompany, getCollection, toast]);

  return { expenses, loading, addExpense, updateExpense, deleteExpense };
}
