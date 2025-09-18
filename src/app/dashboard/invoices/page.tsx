
"use client";

import { PlusCircle, File, MoreHorizontal, Pencil, Trash2, Receipt as ReceiptIcon, AlertCircle, Printer, ShieldCheck } from "lucide-react";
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
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useInvoices, Invoice } from "@/hooks/use-invoices";
import { InvoiceForm, InvoiceFormValues } from "./invoice-form";
import { useToast } from "@/hooks/use-toast";
import { PrintActionButton } from "@/components/print-action-button";

export default function InvoicesPage() {
  const { invoices, loading, error, addInvoice, updateInvoice, authorizeAfipInvoice } = useInvoices();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const { toast } = useToast();

  const handleOpenDialog = (invoice?: Invoice) => {
    setEditingInvoice(invoice || null);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setEditingInvoice(null);
    setIsDialogOpen(false);
  };

  const handleFormSubmit = async (values: InvoiceFormValues) => {
    setIsSubmitting(true);
    try {
      if (editingInvoice) {
        await updateInvoice(editingInvoice.id, values);
      } else {
        await addInvoice(values);
      }
      handleCloseDialog();
    } catch (error) {
      console.error("Failed to submit invoice form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const handleAuthorize = async (invoice: Invoice) => {
    setIsSubmitting(true);
    await authorizeAfipInvoice(invoice.id);
    setIsSubmitting(false);
  }

  const handleDelete = async (invoiceId: string) => {
    // await deleteItem(invoiceId); // This should be a custom function
    toast({
        title: "Funcionalidad no implementada",
        description: "La anulación de facturas debe implementarse de forma segura, revirtiendo transacciones de stock, Cta. Cte. y comunicándose con AFIP.",
        variant: "destructive"
    });
  };

  const getStatusBadge = (status: Invoice['status']) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary">Pendiente</Badge>;
      case "partially_paid":
        return <Badge style={{backgroundColor: 'hsl(var(--accent))'}}>Pago Parcial</Badge>;
      case "paid":
        return <Badge className="bg-green-600">Pagada</Badge>;
      case "authorized":
        return <Badge className="bg-blue-600">Autorizada</Badge>;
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
                No se pudieron cargar las facturas. Por favor, intenta de nuevo más tarde.
              </AlertDescription>
            </Alert>
          </TableCell>
        </TableRow>
      );
    }

    if (invoices.length > 0) {
      return invoices.map((invoice) => (
        <TableRow key={invoice.id}>
          <TableCell className="font-medium">{invoice.afipNumber || invoice.invoiceNumber}</TableCell>
          <TableCell>{invoice.clientName}</TableCell>
          <TableCell>{getStatusBadge(invoice.status)}</TableCell>
          <TableCell className="hidden md:table-cell">
            {format(invoice.date.toDate(), 'dd/MM/yyyy')}
          </TableCell>
          <TableCell>${invoice.total.toFixed(2)}</TableCell>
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
                <DropdownMenuItem onClick={() => handleOpenDialog(invoice)} disabled={!!invoice.cae}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Editar
                </DropdownMenuItem>
                 <PrintActionButton documentType="invoices" documentId={invoice.id} />
                 {!invoice.cae && (
                    <DropdownMenuItem onClick={() => handleAuthorize(invoice)} disabled={isSubmitting}>
                        <ShieldCheck className="mr-2 h-4 w-4" />
                        {isSubmitting ? 'Autorizando...' : 'Autorizar con AFIP'}
                    </DropdownMenuItem>
                 )}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(invoice.id)}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Anular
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
            <ReceiptIcon className="h-4 w-4" />
            <AlertTitle>No hay facturas todavía.</AlertTitle>
            <AlertDescription>
              Crea tu primera factura para empezar a gestionar tu cobranza.
            </AlertDescription>
          </Alert>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">Facturas</h1>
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
              Añadir Factura
            </span>
          </Button>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Tus Facturas</CardTitle>
          <CardDescription>
            Gestiona todas las facturas y su estado de pago.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Factura N°</TableHead>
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
            Mostrando <strong>{invoices.length}</strong> de <strong>{invoices.length}</strong> facturas
          </div>
        </CardFooter>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-headline">{editingInvoice ? "Editar Factura" : "Crear Nueva Factura"}</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto px-1">
            <InvoiceForm
                onSubmit={handleFormSubmit}
                defaultValues={editingInvoice}
                isSaving={isSubmitting}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
