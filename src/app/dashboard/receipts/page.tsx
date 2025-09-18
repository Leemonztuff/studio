
"use client";

import { MoreHorizontal, Printer, AlertCircle, Receipt as ReceiptIcon, PlusCircle } from "lucide-react";
import { format } from "date-fns";
import { useState } from "react";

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
import { useReceipts, type Receipt } from "@/hooks/use-receipts";
import { ReceiptForm, ReceiptFormValues } from "./receipt-form";
import { PrintActionButton } from "@/components/print-action-button";

export default function ReceiptsPage() {
  const { receipts, loading, error, createReceipt } = useReceipts();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleFormSubmit = async (values: ReceiptFormValues) => {
    setIsSubmitting(true);
    try {
      await createReceipt(values);
      setIsDialogOpen(false);
    } catch (err) {
      console.error("Failed to create receipt:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderContent = () => {
    if (loading) {
      return Array.from({ length: 4 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-5 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-32" /></TableCell>
          <TableCell><Skeleton className="h-5 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-20" /></TableCell>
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
                No se pudieron cargar los recibos. Por favor, intenta de nuevo más tarde.
              </AlertDescription>
            </Alert>
          </TableCell>
        </TableRow>
      );
    }

    if (receipts.length > 0) {
      return receipts.map((receipt) => (
        <TableRow key={receipt.id}>
          <TableCell className="font-medium">{receipt.receiptNumber}</TableCell>
          <TableCell>{receipt.clientName}</TableCell>
          <TableCell className="hidden md:table-cell">
            {format(receipt.date.toDate(), 'dd/MM/yyyy')}
          </TableCell>
          <TableCell>${receipt.amount.toFixed(2)}</TableCell>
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
                <PrintActionButton documentType="receipts" documentId={receipt.id} />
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
            <ReceiptIcon className="h-4 w-4" />
            <AlertTitle>No hay recibos emitidos.</AlertTitle>
            <AlertDescription>
              Registra el pago de un cliente para crear tu primer recibo.
            </AlertDescription>
          </Alert>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">Recibos de Cobranza</h1>
         <div className="ml-auto flex items-center gap-2">
            <Button size="sm" className="h-8 gap-1" onClick={() => setIsDialogOpen(true)}>
                <PlusCircle className="h-3.5 w-3.5" />
                <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                Registrar Cobro
                </span>
            </Button>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Tus Recibos</CardTitle>
          <CardDescription>
            Visualiza todos los recibos de pago emitidos a tus clientes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Número</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead className="hidden md:table-cell">Fecha</TableHead>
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
            Mostrando <strong>{receipts.length}</strong> de <strong>{receipts.length}</strong> recibos.
          </div>
        </CardFooter>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col">
            <DialogHeader>
                <DialogTitle className="font-headline">Registrar Nuevo Cobro</DialogTitle>
                <DialogDescription>
                    Selecciona el cliente, el monto y las facturas a las que se aplica este pago.
                </DialogDescription>
            </DialogHeader>
            <div className="overflow-y-auto pr-2">
              <ReceiptForm
                  onSubmit={handleFormSubmit}
                  isSaving={isSubmitting}
              />
            </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
