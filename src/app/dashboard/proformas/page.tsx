"use client";

import { PlusCircle, File, MoreHorizontal, Pencil, Trash2, AlertCircle, Rocket, FileText, Printer } from "lucide-react";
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
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useProformas, Proforma } from "@/hooks/use-proformas";
import { useDeliveryNotes } from "@/hooks/use-delivery-notes";
import { ProformaForm, ProformaFormValues } from "./proforma-form";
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

export default function ProformasPage() {
  const { proformas, loading, error, addProforma, updateProforma, deleteProforma } = useProformas();
  const { createDeliveryNoteFromProforma } = useDeliveryNotes();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingProforma, setEditingProforma] = useState<Proforma | null>(null);
  const { toast } = useToast();

  const handleOpenForm = (proforma?: Proforma) => {
    setEditingProforma(proforma || null);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (values: ProformaFormValues) => {
    setIsSubmitting(true);
    try {
      if (editingProforma) {
        await updateProforma(editingProforma.id, values);
      } else {
        await addProforma(values);
      }
      setIsFormOpen(false);
    } catch (error) {
      console.error("Failed to submit proforma form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (proformaId: string) => {
    await deleteProforma(proformaId);
  };

  const handleCreateDeliveryNote = async (proforma: Proforma) => {
    if (proforma.status !== "pending") {
      toast({
        title: "Acción no permitida",
        description: "Solo se pueden generar remitos de facturas proforma pendientes.",
        variant: "destructive"
      });
      return;
    }
    await createDeliveryNoteFromProforma(proforma);
  };

  const getStatusBadge = (status: Proforma['status']) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary">Pendiente</Badge>;
      case "completed":
        return <Badge>Completado</Badge>;
      case "cancelled":
        return <Badge variant="destructive">Anulado</Badge>;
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
          <TableCell className="font-medium">{proforma.id.substring(0, 7).toUpperCase()}</TableCell>
          <TableCell>{proforma.clientName}</TableCell>
          <TableCell>{getStatusBadge(proforma.status)}</TableCell>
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
                <DropdownMenuItem onClick={() => handleOpenForm(proforma)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Editar Proforma
                </DropdownMenuItem>
                <PrintActionButton documentType="proformas" documentId={proforma.id} />
                {proforma.status === 'pending' && (
                  <DropdownMenuItem onClick={() => handleCreateDeliveryNote(proforma)}>
                    <Rocket className="mr-2 h-4 w-4" />
                    Generar Remito
                  </DropdownMenuItem>
                )}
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
        <TableCell colSpan={6} className="h-24 text-center">
          <Alert className="max-w-md mx-auto">
            <FileText className="h-4 w-4" />
            <AlertTitle>No hay facturas proforma todavía.</AlertTitle>
            <AlertDescription>
              Crea tu primera factura proforma para empezar a gestionar tus ventas.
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
          <Button size="sm" variant="outline" className="h-8 gap-1">
            <File className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
              Exportar
            </span>
          </Button>
          <Button size="sm" className="h-8 gap-1" onClick={() => handleOpenForm()}>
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
            Visualiza y gestiona todas las ofertas comerciales a tus clientes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Referencia</TableHead>
                <TableHead>Cliente</TableHead>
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
            Mostrando <strong>{proformas.length}</strong> de <strong>{proformas.length}</strong> facturas proforma
          </div>
        </CardFooter>
      </Card>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-headline">{editingProforma ? "Editar Factura Proforma" : "Crear Nueva Factura Proforma"}</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto px-1">
            <ProformaForm
              onSubmit={handleFormSubmit}
              defaultValues={editingProforma}
              isSaving={isSubmitting}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
