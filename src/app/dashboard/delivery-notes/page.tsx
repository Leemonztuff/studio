
"use client";

import { useState } from "react";
import { format } from "date-fns";
import { MoreHorizontal, Pencil, Trash2, Rocket, AlertCircle } from "lucide-react";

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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useDeliveryNotes, DeliveryNote } from "@/hooks/use-delivery-notes";
import { DeliveryNoteStatusForm, DeliveryNoteStatusFormValues } from "./delivery-note-status-form";

export default function DeliveryNotesPage() {
  const { deliveryNotes, loading, error, updateDeliveryNoteStatus } = useDeliveryNotes();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedDeliveryNote, setSelectedDeliveryNote] = useState<DeliveryNote | null>(null);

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
             <Button variant="outline" size="sm" onClick={() => handleOpenDialog(note)}>
                <Pencil className="h-4 w-4 mr-2"/>
                Actualizar Estado
             </Button>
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
              Crea un pedido y genera un remito para comenzar a gestionar tus envíos.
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
            Supervisa el estado de todos tus envíos y entregas.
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
