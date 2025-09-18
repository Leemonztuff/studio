
"use client";

import { useState } from "react";
import { format } from "date-fns";
import { MoreHorizontal, Pencil, Rocket, AlertCircle, Receipt, Printer } from "lucide-react";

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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useDeliveryNotes, DeliveryNote } from "@/hooks/use-delivery-notes";
import { useInvoices } from "@/hooks/use-invoices";
import { DeliveryNoteStatusForm, DeliveryNoteStatusFormValues } from "./delivery-note-status-form";
import { useToast } from "@/hooks/use-toast";
import { PrintActionButton } from "@/components/print-action-button";

export default function DeliveryNotesPage() {
  const { deliveryNotes, loading, error, updateDeliveryNoteStatus } = useDeliveryNotes();
  const { createInvoiceFromDeliveryNote } = useInvoices();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedDeliveryNote, setSelectedDeliveryNote] = useState<DeliveryNote | null>(null);
  const { toast } = useToast();

  const handleOpenDialog = (note: DeliveryNote) => {
    setSelectedDeliveryNote(note);
    setIsDialogOpen(true);
  };

  const handleFormSubmit = async (values: DeliveryNoteStatusFormValues) => {
    if (!selectedDeliveryNote) return;
    setIsSubmitting(true);
    try {
      await updateDeliveryNoteStatus(selectedDeliveryNote.id, values);
      setIsDialogOpen(false);
    } catch (error) {
      console.error("Failed to update status:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateInvoice = async (note: DeliveryNote) => {
    if (note.relatedInvoiceId) {
      toast({
        title: "Remito ya facturado",
        description: "Este remito ya tiene una factura asociada.",
        variant: "destructive"
      });
      return;
    }
    await createInvoiceFromDeliveryNote(note.id);
  };

  const getStatusBadge = (status: DeliveryNote['status']) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary">Pendiente</Badge>;
      case "in_transit":
        return <Badge style={{backgroundColor: 'hsl(var(--accent))'}}>En Tránsito</Badge>;
      case "delivered":
        return <Badge>Entregado</Badge>;
      case "cancelled":
        return <Badge variant="destructive">Anulado</Badge>;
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
                No se pudieron cargar los remitos. Por favor, intenta de nuevo más tarde.
              </AlertDescription>
            </Alert>
          </TableCell>
        </TableRow>
      );
    }

    if (deliveryNotes.length > 0) {
      return deliveryNotes.map((note) => (
        <TableRow key={note.id}>
          <TableCell className="font-medium">{note.deliveryNoteNumber}</TableCell>
          <TableCell>{note.clientName}</TableCell>
          <TableCell>{getStatusBadge(note.status)}</TableCell>
          <TableCell className="hidden md:table-cell">{note.trackingNumber || "-"}</TableCell>
          <TableCell className="hidden md:table-cell">
            {note.dispatchDate ? format(note.dispatchDate.toDate(), 'dd/MM/yyyy') : "-"}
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
                <DropdownMenuItem onClick={() => handleOpenDialog(note)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Actualizar Estado
                </DropdownMenuItem>
                 <PrintActionButton documentType="delivery-notes" documentId={note.id} />
                <DropdownMenuItem onClick={() => handleCreateInvoice(note)} disabled={!!note.relatedInvoiceId}>
                  <Receipt className="mr-2 h-4 w-4" />
                  Generar Factura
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
            <Rocket className="h-4 w-4" />
            <AlertTitle>No hay remitos todavía.</AlertTitle>
            <AlertDescription>
              Crea una Factura Proforma y genera un remito para comenzar a gestionar tus envíos.
            </AlertDescription>
          </Alert>
        </TableCell>
      </TableRow>
    );
  };


  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">Remitos de Entrega</h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Gestión de Remitos</CardTitle>
          <CardDescription>
            Supervisa el estado de todos tus envíos y entregas. Los remitos se generan desde las Facturas Proforma.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Remito N°</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="hidden md:table-cell">N° de Seguimiento</TableHead>
                <TableHead className="hidden md:table-cell">Fecha de Despacho</TableHead>
                <TableHead>Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {renderContent()}
            </TableBody>
          </Table>
        </CardContent>
        <CardFooter>
          <div className="text-xs text-muted-foreground">
            Mostrando <strong>{deliveryNotes.length}</strong> de <strong>{deliveryNotes.length}</strong> remitos
          </div>
        </CardFooter>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-headline">Actualizar Estado del Remito</DialogTitle>
             <DialogDescription>
              Modifica la información de envío para actualizar el estado del remito.
            </DialogDescription>
          </DialogHeader>
          {selectedDeliveryNote && (
            <DeliveryNoteStatusForm
              onSubmit={handleFormSubmit}
              defaultValues={selectedDeliveryNote}
              isSaving={isSubmitting}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
