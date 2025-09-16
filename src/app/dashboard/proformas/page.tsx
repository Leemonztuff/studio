
"use client";

import { MoreHorizontal, Pencil, Trash2, Receipt, AlertCircle, Printer, FileCheck } from "lucide-react";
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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useProformas, Proforma } from "@/hooks/use-proformas";
import { useReceipts } from "@/hooks/use-receipts";
import { useToast } from "@/hooks/use-toast";
import { PrintActionButton } from "../print/print-action-button";

export default function ProformasPage() {
  const { proformas, loading, error, deleteProforma, updateProformaStatus } = useProformas();
  const { createReceiptFromProforma } = useReceipts();
  const { toast } = useToast();

  const handleMarkAsPaid = async (proforma: Proforma) => {
    if (proforma.status === 'paid') return;
    await updateProformaStatus(proforma.id, 'paid');
    toast({
        title: "Proforma Pagada",
        description: "La factura proforma ha sido marcada como pagada.",
    });
  }
  
  const handleGenerateReceipt = async (proforma: Proforma) => {
      if (proforma.status !== 'paid') {
          toast({
              title: "Acción no permitida",
              description: "Solo puedes generar recibos de proformas pagadas.",
              variant: "destructive"
          });
          return;
      }
      await createReceiptFromProforma(proforma);
  }

  const getStatusBadge = (status: Proforma['status']) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary">Pendiente</Badge>;
      case "paid":
        return <Badge>Pagada</Badge>;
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
          <TableCell className="font-medium">{proforma.proformaNumber}</TableCell>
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
                <PrintActionButton documentType="proformas" documentId={proforma.id} />
                <DropdownMenuSeparator />
                {proforma.status === 'pending' && (
                  <DropdownMenuItem onClick={() => handleMarkAsPaid(proforma)}>
                    <FileCheck className="mr-2 h-4 w-4" />
                    Marcar como Pagada
                  </DropdownMenuItem>
                )}
                 {proforma.status === 'paid' && !proforma.relatedReceiptId && (
                  <DropdownMenuItem onClick={() => handleGenerateReceipt(proforma)}>
                    <Receipt className="mr-2 h-4 w-4" />
                    Generar Recibo
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive" onClick={() => deleteProforma(proforma.id)}>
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
            <Receipt className="h-4 w-4" />
            <AlertTitle>No hay facturas proforma.</AlertTitle>
            <AlertDescription>
              Genera una proforma desde una nota de pedido para solicitar un pago.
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
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Tus Facturas Proforma</CardTitle>
          <CardDescription>
            Gestiona los documentos de pago anticipado o presupuestos formales.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Número</TableHead>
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
            Mostrando <strong>{proformas.length}</strong> de <strong>{proformas.length}</strong> facturas proforma.
          </div>
        </CardFooter>
      </Card>
    </>
  );
}
