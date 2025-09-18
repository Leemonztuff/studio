
"use client";

import { CreditCard } from "lucide-react";
import { format } from "date-fns";
import { useExpenses, Expense, ExpenseFormValues } from "@/hooks/use-expenses";
import { ExpenseForm } from "./expense-form";
import { DashboardPage } from "@/components/dashboard-page";
import { useCompany } from "@/hooks/use-company";

export default function ExpensesPage() {
  const { expenses, loading, error, addExpense, updateExpense, deleteExpense } = useExpenses();
  const { activeRole } = useCompany();

  const expenseColumns = [
    { header: "Fecha", accessor: (e: Expense) => format(e.date.toDate(), 'dd/MM/yyyy') },
    { header: "Descripción", accessor: (e: Expense) => e.description },
    { header: "Categoría", accessor: (e: Expense) => e.category, hiddenOnMobile: true },
    { header: "Monto", accessor: (e: Expense) => `$${e.amount.toFixed(2)}`, isNumeric: true },
  ];

  const handleAdd = (values: ExpenseFormValues) => addExpense(values);
  const handleUpdate = (values: ExpenseFormValues) => {
    if ('id' in values) {
      updateExpense((values as Expense).id, values);
    }
    return Promise.resolve(true);
  };

  return (
    <DashboardPage<Expense>
      pageTitle="Gastos"
      data={expenses}
      columns={expenseColumns}
      loading={loading}
      error={error}
      onAdd={handleAdd}
      onUpdate={handleUpdate}
      onDelete={(expense) => deleteExpense(expense.id)}
      FormComponent={ExpenseForm}
      formDialogProps={{
        title: { add: "Registrar Gasto", edit: "Editar Gasto" },
        description: { add: "Completa los datos para registrar un nuevo gasto.", edit: "Modifica los datos del gasto." },
        className: "sm:max-w-lg"
      }}
      searchPlaceholder="Buscar por descripción..."
      searchKey="description"
      emptyState={{
        Icon: CreditCard,
        title: "No se encontraron gastos.",
        description: "Añade tu primer gasto para empezar a controlar tus finanzas.",
      }}
      permissions={{
        write: ['admin', 'accountant'],
        delete: ['admin']
      }}
      activeRole={activeRole}
    />
  );
}

    