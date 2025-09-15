"use client";

import { PlusCircle, File, MoreHorizontal, Pencil, Trash2, ShoppingCartIcon, AlertCircle } from "lucide-react";
import { useState } from "react";
import { format } from "date-fns";

import { Badge } from "@/components/ui/badge";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { usePurchases, Purchase } from "@/hooks/use-purchases";
import { PurchaseForm, PurchaseFormValues } from "./purchase-form";

export default function PurchasesPage() {
  const { purchases, loading, error, addPurchase, updatePurchase, deletePurchase } = usePurchases();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<Purchase | null>(null);

  const handleOpenDialog = (purchase?: Purchase) => {
    setEditingPurchase(purchase || null);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setEditingPurchase(null);
    setIsDialogOpen(false);
  };

  const handleFormSubmit = async (values: PurchaseFormValues) => {
    setIsSubmitting(true);
    try {
      if (editingPurchase) {
        await updatePurchase(editingPurchase.id, values);
      } else {
        await addPurchase(values);
      }
      handleCloseDialog();
    } catch (error) {
      console.error("Failed to submit purchase form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (purchaseId: string) => {
    await deletePurchase(purchaseId);
  };

  const getStatusBadge = (status: Purchase['status']) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary">Pendiente</Badge>;
      case "received":
        return <Badge>Recibida</Badge>;
      case "cancelled":
        return <Badge variant="destructive">Anulada</Badge>;
      default:
        return <Badge variant="outline">Desconocido</Badge>;
    }
  };

  const renderContent = () => {
    if (loading) {
      return Array.from({ length: 4 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-5 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-32" /></TableCell>
          <TableCell><Skeleton className="h-5 w-20" /></TableCell>
          <TableCell><Skeleton className="h-5 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-8" /></TableCell>
        </TableRow>
      ));
    }
    
    if (error) {
      return (
        <TableRow>
          <TableCell colSpan={6} className="h-24 text-center">
            <Alert variant="destructive" className="max-w-md mx-auto">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Error al cargar los datos</AlertTitle>
              <AlertDescription>
                No se pudieron cargar las compras. Por favor, intenta de nuevo más tarde.
              </AlertDescription>
            </Alert>
          </TableCell>
        </TableRow>
      );
    }

    if (purchases.length > 0) {
      return purchases.map((purchase) => (
        <TableRow key={purchase.id}>
          <TableCell className="font-medium">{purchase.purchaseNumber}</TableCell>
          <TableCell>{purchase.supplierName}</TableCell>
          <TableCell>{getStatusBadge(purchase.status)}</TableCell>
          <TableCell className="hidden md:table-cell">
            {format(purchase.date.toDate(), 'dd/MM/yyyy')}
          </TableCell>
          <TableCell>${purchase.total.toFixed(2)}</TableCell>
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
                <DropdownMenuItem onClick={() => handleOpenDialog(purchase)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Editar
                </DropdownMenuItem>
                <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(purchase.id)}>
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
        <TableCell colSpan={6} className="h-24 text-center">
          <Alert className="max-w-md mx-auto">
            <ShoppingCartIcon className="h-4 w-4" />
            <AlertTitle>No hay compras todavía.</AlertTitle>
            <AlertDescription>
              Crea tu primera compra para empezar a gestionar tu inventario y gastos.
            </AlertDescription>
          </Alert>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">Compras</h1>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant="outline" className="h-8 gap-1">
            <File className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
              Exportar
            </span>
          </Button>
          <Button size="sm" className="h-8 gap-1" onClick={() => handleOpenDialog()}>
            <PlusCircle className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
              Añadir Compra
            </span>
          </Button>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Tus Compras</CardTitle>
          <CardDescription>
            Gestiona todas las compras a tus proveedores.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Compra N°</TableHead>
                <TableHead>Proveedor</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="hidden md:table-cell">Fecha</TableHead>
                <TableHead>Total</TableHead>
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
            Mostrando <strong>{purchases.length}</strong> de <strong>{purchases.length}</strong> compras
          </div>
        </CardFooter>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-headline">{editingPurchase ? "Editar Compra" : "Crear Nueva Compra"}</DialogTitle>
             <DialogDescription>
              {editingPurchase ? "Modifica los detalles de la compra." : "Completa el formulario para registrar una nueva compra."}
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-y-auto px-1">
            <PurchaseForm
                onSubmit={handleFormSubmit}
                defaultValues={editingPurchase}
                isSaving={isSubmitting}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
