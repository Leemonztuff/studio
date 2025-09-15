
"use client";

import { useState, useEffect, useCallback } from "react";
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  doc,
  serverTimestamp,
  updateDoc,
  deleteDoc,
  Timestamp,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";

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
  const { activeCompany } = useCompany();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { toast } = useToast();

  const getExpensesCollection = useCallback(() => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/expenses`);
  }, [activeCompany]);

  useEffect(() => {
    if (!activeCompany) {
        setExpenses([]);
        setLoading(false);
        return;
    }

    setLoading(true);
    setError(null);
    const expensesCollectionRef = getExpensesCollection();
    const q = query(expensesCollectionRef, orderBy("date", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const expensesData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        } as Expense));
        setExpenses(expensesData);
        setLoading(false);
      },
      (err) => {
        console.error("Error fetching expenses:", err);
        setError(err);
        toast({
          title: "Error al cargar gastos",
          description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
          variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCompany, getExpensesCollection, toast]);

  const addExpense = useCallback(
    async (expenseData: ExpenseFormValues) => {
      try {
        const expensesCollectionRef = getExpensesCollection();
        await addDoc(expensesCollectionRef, {
          ...expenseData,
          date: Timestamp.fromDate(expenseData.date),
          createdAt: serverTimestamp(),
        });
        toast({
          title: "¡Éxito!",
          description: "El gasto se ha registrado correctamente.",
        });
      } catch (error) {
        console.error("Error adding expense: ", error);
        toast({
          title: "Error al registrar gasto",
          description: "Hubo un problema al guardar el gasto.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [getExpensesCollection, toast]
  );
  

  const updateExpense = useCallback(
    async (expenseId: string, expenseData: ExpenseUpdateInput) => {
       try {
        const expenseRef = doc(getExpensesCollection(), expenseId);
        const updateData: any = { ...expenseData, updatedAt: serverTimestamp() };
        if (expenseData.date) {
            updateData.date = Timestamp.fromDate(expenseData.date);
        }
        await updateDoc(expenseRef, updateData);

        toast({
          title: "¡Éxito!",
          description: "El gasto se ha actualizado correctamente.",
        });
      } catch (error) {
        console.error("Error updating expense: ", error);
        toast({
          title: "Error al actualizar",
          description: "Hubo un problema al modificar el gasto.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [getExpensesCollection, toast]
  );

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      try {
        const expenseRef = doc(getExpensesCollection(), expenseId);
        await deleteDoc(expenseRef);
        toast({
          title: "Gasto Eliminado",
          description: "El gasto ha sido eliminado correctamente.",
        });
      } catch (error) {
        console.error("Error deleting expense: ", error);
        toast({
          title: "Error al eliminar",
          description: "Hubo un problema al eliminar el gasto.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [getExpensesCollection, toast]
  );
  

  return { expenses, loading, error, addExpense, updateExpense, deleteExpense };
}
