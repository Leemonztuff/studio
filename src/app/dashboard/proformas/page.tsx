
"use client";

import { PlusCircle, MoreHorizontal, Trash2, AlertCircle, FileText, Printer } from "lucide-react";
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
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useProformas, Proforma, ProformaFormValues } from "@/hooks/use-proformas";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { PrintActionButton } from "../print/print-action-button";
import { ProformaForm } from "./proforma-form";

export default function ProformasPage() {
  const { proformas, loading, error, addProforma, deleteProforma } = useProformas();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleOpenForm = () => {
    setIsFormOpen(true);
  };
  
  const handleCloseForm = () => {
    setIsFormOpen(false);
  }

  const handleFormSubmit = async (values: ProformaFormValues) => {
    setIsSubmitting(true);
    try {
      await addProforma(values);
      handleCloseForm();
    } catch (error) {
      console.error("Failed to submit proforma form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (proformaId: string) => {
    await deleteProforma(proformaId);
  };
  
  const renderContent = () => {
    if (loading) {
      return Array.from({ length: 4 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-5 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-32" /></TableCell>
          <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-24" /></TableCell>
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
                No se pudieron cargar las facturas proforma. Por favor, intenta de nuevo más tarde.
              </AlertDescription>
            </Alert>
          </TableCell>
        </TableRow>
      );
    }

    if (proformas.length > 0) {
      return proformas.map((proforma) => (
        <TableRow key={proforma.id}>
          <TableCell className="font-mono">{proforma.proformaNumber}</TableCell>
          <TableCell>{proforma.clientName}</TableCell>
          <TableCell className="hidden md:table-cell">
            {format(proforma.date.toDate(), 'dd/MM/yyyy')}
          </TableCell>
          <TableCell>${proforma.total.toFixed(2)}</TableCell>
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
                <PrintActionButton documentType="proformas" documentId={proforma.id} />
                <DropdownMenuSeparator />
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button className="relative flex cursor-default select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 w-full text-destructive">
                      <Trash2 className="mr-2 h-4 w-4" />
                      Eliminar
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Esta acción no se puede deshacer. Esto eliminará permanentemente la factura proforma.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction onClick={() => handleDelete(proforma.id)} className="bg-destructive hover:bg-destructive/90">
                        Sí, eliminar
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>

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
            <FileText className="h-4 w-4" />
            <AlertTitle>No hay facturas proforma todavía.</AlertTitle>
            <AlertDescription>
              Crea tu primera factura proforma para enviar presupuestos a tus clientes.
            </AlertDescription>
          </Alert>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">Facturas Proforma</h1>
        <div className="ml-auto flex items-center gap-2">
            <Button size="sm" className="h-8 gap-1" onClick={handleOpenForm}>
                <PlusCircle className="h-3.5 w-3.5" />
                <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                Añadir Proforma
                </span>
            </Button>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Tus Facturas Proforma</CardTitle>
          <CardDescription>
            Documentos no oficiales para seguimiento interno o presupuestos comerciales.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Número</TableHead>
                <TableHead>Cliente</TableHead>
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
            Mostrando <strong>{proformas.length}</strong> de <strong>{proformas.length}</strong> facturas proforma
          </div>
        </CardFooter>
      </Card>
      
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-headline">Crear Nueva Factura Proforma</DialogTitle>
             <DialogDescription>
              Completa el formulario para crear una nueva factura proforma.
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-y-auto px-1">
            <ProformaForm
              onSubmit={handleFormSubmit}
              isSaving={isSubmitting}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
