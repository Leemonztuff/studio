
"use client";

import { useCallback } from "react";
import { Timestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";
import { createExpense as createExpenseService, updateExpense as updateExpenseService, deleteExpense as deleteExpenseService } from "@/services/expense-service";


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
  const { toast } = useToast();
  const {
    data: expenses,
    loading,
  } = useCollection<Expense>("expenses");


  const addExpense = useCallback(async (expenseData: ExpenseFormValues) => {
      try {
        await createExpenseService(expenseData);
        toast({
          title: "Gasto Registrado",
          description: "El gasto y el movimiento de caja han sido registrados.",
        });
        return true;
      } catch (error: any) {
        console.error("Error adding expense: ", error);
        toast({
          title: "Error al Registrar",
          description: error.message || "No se pudo registrar el gasto.",
          variant: "destructive",
        });
        return false;
      }
    }, [toast]);

  const updateExpense = useCallback(async (expenseId: string, expenseData: ExpenseUpdateInput) => {
      try {
        await updateExpenseService(expenseId, expenseData);
        toast({
          title: "Gasto Actualizado",
          description: "El gasto y el movimiento de caja han sido actualizados.",
        });
        return true;
      } catch (error: any) {
        console.error("Error updating expense: ", error);
        toast({
          title: "Error al Actualizar",
          description: error.message || "No se pudo actualizar el gasto.",
          variant: "destructive",
        });
        return false;
      }
    }, [toast]);

  const deleteExpense = useCallback(async (expenseId: string) => {
    try {
      await deleteExpenseService(expenseId);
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
    }
  }, [toast]);

  return { expenses, loading, addExpense, updateExpense, deleteExpense };
}
