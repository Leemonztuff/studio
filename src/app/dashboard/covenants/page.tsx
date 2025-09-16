
"use client";

import { PlusCircle, File, MoreHorizontal, Pencil, Trash2, AlertCircle, Handshake } from "lucide-react";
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
import { useCovenants, Covenant } from "@/hooks/use-covenants";
import { CovenantForm, CovenantFormValues } from "./covenant-form";


export default function CovenantsPage() {
  const { covenants, loading, error, addCovenant, updateCovenant, deleteCovenant } = useCovenants();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingCovenant, setEditingCovenant] = useState<Covenant | null>(null);

  const handleOpenDialog = (covenant?: Covenant) => {
    setEditingCovenant(covenant || null);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setEditingCovenant(null);
    setIsDialogOpen(false);
  };

  const handleFormSubmit = async (values: CovenantFormValues) => {
    setIsSubmitting(true);

    const cleanedValues: Partial<CovenantFormValues> = { ...values };

    if (cleanedValues.discountPercentage === '' || cleanedValues.discountPercentage === null || cleanedValues.discountPercentage === undefined || isNaN(Number(cleanedValues.discountPercentage))) {
        delete cleanedValues.discountPercentage;
    }
    if (cleanedValues.freeShippingThreshold === '' || cleanedValues.freeShippingThreshold === null || cleanedValues.freeShippingThreshold === undefined || isNaN(Number(cleanedValues.freeShippingThreshold))) {
       delete cleanedValues.freeShippingThreshold;
    }


    try {
      if (editingCovenant) {
        await updateCovenant(editingCovenant.id, cleanedValues as CovenantFormValues);
      } else {
        await addCovenant(cleanedValues as CovenantFormValues);
      }
      handleCloseDialog();
    } catch (error) {
      console.error("Failed to submit covenant form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (covenantId: string) => {
    await deleteCovenant(covenantId);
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
                No se pudieron cargar los convenios. Por favor, intenta de nuevo más tarde.
              </AlertDescription>
            </Alert>
          </TableCell>
        </TableRow>
      );
    }

    if (covenants.length > 0) {
      return covenants.map((covenant) => (
        <TableRow key={covenant.id}>
          <TableCell className="font-medium">{covenant.name}</TableCell>
          <TableCell>{covenant.description || '-'}</TableCell>
          <TableCell className="hidden md:table-cell">
            {covenant.createdAt ? format(covenant.createdAt.toDate(), 'dd/MM/yyyy') : '-'}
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
                <DropdownMenuItem onClick={() => handleOpenDialog(covenant)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Editar
                </DropdownMenuItem>
                <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(covenant.id)}>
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
            <Handshake className="h-4 w-4" />
            <AlertTitle>No hay convenios creados.</AlertTitle>
            <AlertDescription>
              Crea tu primer convenio para definir acuerdos comerciales con tus clientes.
            </AlertDescription>
          </Alert>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">Convenios Comerciales</h1>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" className="h-8 gap-1" onClick={() => handleOpenDialog()}>
            <PlusCircle className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
              Añadir Convenio
            </span>
          </Button>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Tus Convenios</CardTitle>
          <CardDescription>
            Gestiona los diferentes acuerdos comerciales, listas de precios y promociones para tus clientes.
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
            Mostrando <strong>{covenants.length}</strong> de <strong>{covenants.length}</strong> convenios.
          </div>
        </CardFooter>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-headline">{editingCovenant ? "Editar Convenio" : "Crear Nuevo Convenio"}</DialogTitle>
            <DialogDescription>
                Define las reglas de negocio, precios y promociones para este acuerdo comercial.
            </DialogDescription>
          </DialogHeader>
           <div className="overflow-y-auto pr-6">
                <CovenantForm
                    onSubmit={handleFormSubmit}
                    defaultValues={editingCovenant}
                    isSaving={isSubmitting}
                />
           </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
