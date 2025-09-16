
"use client";

import { PlusCircle, MoreHorizontal, Pencil, Trash2, AlertCircle, ListRestart } from "lucide-react";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { usePricelists, Pricelist } from "@/hooks/use-pricelists";
import { PricelistForm, PricelistFormValues } from "./pricelist-form";


export default function PricelistsPage() {
  const { pricelists, loading, error, addPricelist, updatePricelist, deletePricelist } = usePricelists();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingPricelist, setEditingPricelist] = useState<Pricelist | null>(null);

  const handleOpenDialog = (pricelist?: Pricelist) => {
    setEditingPricelist(pricelist || null);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setEditingPricelist(null);
    setIsDialogOpen(false);
  };

  const handleFormSubmit = async (values: PricelistFormValues) => {
    setIsSubmitting(true);
    try {
      if (editingPricelist) {
        await updatePricelist(editingPricelist.id, values);
      } else {
        await addPricelist(values);
      }
      handleCloseDialog();
    } catch (error) {
      console.error("Failed to submit pricelist form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (pricelistId: string) => {
    await deletePricelist(pricelistId);
  };

  const renderContent = () => {
    if (loading) {
      return Array.from({ length: 4 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-5 w-32" /></TableCell>
          <TableCell><Skeleton className="h-5 w-48" /></TableCell>
          <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-8" /></TableCell>
        </TableRow>
      ));
    }
    
    if (error) {
      return (
        <TableRow>
          <TableCell colSpan={4} className="h-24 text-center">
            <Alert variant="destructive" className="max-w-md mx-auto">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Error al cargar los datos</AlertTitle>
              <AlertDescription>
                No se pudieron cargar las listas de precios. Por favor, intenta de nuevo más tarde.
              </AlertDescription>
            </Alert>
          </TableCell>
        </TableRow>
      );
    }

    if (pricelists.length > 0) {
      return pricelists.map((pricelist) => (
        <TableRow key={pricelist.id}>
          <TableCell className="font-medium">{pricelist.name}</TableCell>
          <TableCell>{pricelist.description || '-'}</TableCell>
          <TableCell className="hidden md:table-cell">
            {pricelist.createdAt ? format(pricelist.createdAt.toDate(), 'dd/MM/yyyy') : '-'}
          </TableCell>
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
                <DropdownMenuItem onClick={() => handleOpenDialog(pricelist)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Editar
                </DropdownMenuItem>
                <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(pricelist.id)}>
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
        <TableCell colSpan={4} className="h-24 text-center">
          <Alert className="max-w-md mx-auto">
            <ListRestart className="h-4 w-4" />
            <AlertTitle>No hay listas de precios creadas.</AlertTitle>
            <AlertDescription>
              Crea tu primera lista para empezar a asignar precios personalizados a tus convenios.
            </AlertDescription>
          </Alert>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">Listas de Precios</h1>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" className="h-8 gap-1" onClick={() => handleOpenDialog()}>
            <PlusCircle className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
              Añadir Lista
            </span>
          </Button>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Tus Listas de Precios</CardTitle>
          <CardDescription>
            Crea y gestiona diferentes listas de precios para tus productos.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Descripción</TableHead>
                <TableHead className="hidden md:table-cell">Fecha de Creación</TableHead>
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
            Mostrando <strong>{pricelists.length}</strong> de <strong>{pricelists.length}</strong> listas.
          </div>
        </CardFooter>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-headline">{editingPricelist ? "Editar Lista de Precios" : "Crear Nueva Lista de Precios"}</DialogTitle>
             <DialogDescription>
              {editingPricelist ? "Modifica los detalles y precios de la lista." : "Define un nombre y asigna precios a los productos."}
            </DialogDescription>
          </DialogHeader>
           <div className="overflow-y-auto px-1">
            <PricelistForm
                onSubmit={handleFormSubmit}
                defaultValues={editingPricelist}
                isSaving={isSubmitting}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
