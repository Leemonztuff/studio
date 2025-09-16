
"use client";

import { useCallback } from "react";
import { Timestamp, serverTimestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";

export interface Expense {
  id: string;
  date: Timestamp;
  description: string;
  amount: number;
  category: string;
  paymentMethod: "cash" | "bank_transfer" | "credit_card" | "other";
  notes?: string;
  createdAt: Timestamp;
}

export type ExpenseFormValues = {
  date: Date;
  description: string;
  amount: number;
  category: string;
  paymentMethod: Expense['paymentMethod'];
  notes?: string;
};

export type ExpenseUpdateInput = Partial<ExpenseFormValues>;

export function useExpenses() {
  const {
    data: expenses,
    loading,
    addItem,
    updateItem,
    deleteItem: deleteExpense,
  } = useCollection<Expense>("expenses");

  const addExpense = useCallback(
    async (expenseData: ExpenseFormValues) => {
      await addItem({
        ...expenseData,
        date: Timestamp.fromDate(expenseData.date),
      });
    },
    [addItem]
  );

  const updateExpense = useCallback(
    async (expenseId: string, expenseData: ExpenseUpdateInput) => {
      const updateData: any = { ...expenseData };
      if (expenseData.date) {
        updateData.date = Timestamp.fromDate(expenseData.date);
      }
      await updateItem(expenseId, updateData);
    },
    [updateItem]
  );

  return { expenses, loading, addExpense, updateExpense, deleteExpense };
}
