
"use client";

import { PlusCircle, MoreHorizontal, Pencil, Trash2, CreditCard, AlertCircle } from "lucide-react";
import { useState } from "react";
import { format } from "date-fns";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useExpenses, Expense } from "@/hooks/use-expenses";
import { ExpenseForm, ExpenseFormValues } from "./expense-form";

export default function ExpensesPage() {
  const { expenses, loading, error, addExpense, updateExpense, deleteExpense } = useExpenses();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const handleOpenDialog = (expense?: Expense) => {
    setEditingExpense(expense || null);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setEditingExpense(null);
    setIsDialogOpen(false);
  };

  const handleFormSubmit = async (values: ExpenseFormValues) => {
    setIsSubmitting(true);
    try {
      if (editingExpense) {
        await updateExpense(editingExpense.id, values);
      } else {
        await addExpense(values);
      }
      handleCloseDialog();
    } catch (error) {
      console.error("Failed to submit expense form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (expenseId: string) => {
    await deleteExpense(expenseId);
  };

  const renderContent = () => {
    if (loading) {
      return Array.from({ length: 4 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-5 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-32" /></TableCell>
          <TableCell><Skeleton className="h-5 w-20" /></TableCell>
          <TableCell><Skeleton className="h-5 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-8" /></TableCell>
        </TableRow>
      ));
    }
    
    if (error) {
      return (
        <TableRow>
          <TableCell colSpan={5} className="h-24 text-center">
            <Alert variant="destructive" className="max-w-md mx-auto">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Error al cargar los datos</AlertTitle>
              <AlertDescription>
                No se pudieron cargar los gastos. Por favor, intenta de nuevo más tarde.
              </AlertDescription>
            </Alert>
          </TableCell>
        </TableRow>
      );
    }

    if (expenses.length > 0) {
      return expenses.map((expense) => (
        <TableRow key={expense.id}>
          <TableCell className="font-medium">{format(expense.date.toDate(), 'dd/MM/yyyy')}</TableCell>
          <TableCell>{expense.description}</TableCell>
          <TableCell>{expense.category}</TableCell>
          <TableCell>${expense.amount.toFixed(2)}</TableCell>
          <TableCell>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button aria-haspopup="true" size="icon" variant="ghost">
                  <MoreHorizontal className="h-4 w-4" />
                  <span className="sr-only">Toggle menu</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => handleOpenDialog(expense)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Editar
                </DropdownMenuItem>
                <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(expense.id)}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Eliminar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </TableCell>
        </TableRow>
      ));
    }

    return (
      <TableRow>
        <TableCell colSpan={5} className="h-24 text-center">
          <Alert className="max-w-md mx-auto">
            <CreditCard className="h-4 w-4" />
            <AlertTitle>No hay gastos registrados.</AlertTitle>
            <AlertDescription>
              Añade tu primer gasto para empezar a controlar tus finanzas.
            </AlertDescription>
          </Alert>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">Gastos</h1>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" className="h-8 gap-1" onClick={() => handleOpenDialog()}>
            <PlusCircle className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
              Añadir Gasto
            </span>
          </Button>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Registro de Gastos</CardTitle>
          <CardDescription>
            Gestiona todos los gastos operativos de tu negocio.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Descripción</TableHead>
                <TableHead>Categoría</TableHead>
                <TableHead>Monto</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {renderContent()}
            </TableBody>
          </Table>
        </CardContent>
        <CardFooter>
          <div className="text-xs text-muted-foreground">
            Mostrando <strong>{expenses.length}</strong> de <strong>{expenses.length}</strong> gastos
          </div>
        </CardFooter>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-headline">{editingExpense ? "Editar Gasto" : "Registrar Nuevo Gasto"}</DialogTitle>
          </DialogHeader>
          <ExpenseForm
              onSubmit={handleFormSubmit}
              defaultValues={editingExpense}
              isSaving={isSubmitting}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
