
"use client";

import { PlusCircle, File, MoreHorizontal, Pencil, Trash2, ListFilter, FileText } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { useQuotes, Quote, QuoteStatus, QuoteInput } from "@/hooks/use-quotes";
import { QuoteForm } from "./quote-form";
import { useSales } from "@/hooks/use-sales";

const statusTranslations: Record<QuoteStatus, string> = {
  draft: "Borrador",
  sent: "Enviado",
  accepted: "Aceptado",
  rejected: "Rechazado",
};

export default function QuotesPage() {
  const { quotes, loading, addQuote, updateQuote, deleteQuote, getQuote } = useQuotes();
  const { addSaleFromQuote } = useSales();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingQuote, setEditingQuote] = useState<Quote | null>(null);

  const getStatusBadge = (status: QuoteStatus) => {
    switch (status) {
      case 'accepted':
        return <Badge variant="secondary">{statusTranslations[status]}</Badge>;
      case 'sent':
        return <Badge className="bg-blue-500 hover:bg-blue-600">{statusTranslations[status]}</Badge>;
      case 'draft':
        return <Badge variant="outline">{statusTranslations[status]}</Badge>;
      case 'rejected':
        return <Badge variant="destructive">{statusTranslations[status]}</Badge>;
    }
  }

  const handleOpenDialog = (quote?: Quote) => {
    setEditingQuote(quote || null);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setEditingQuote(null);
    setIsDialogOpen(false);
  }

  const handleFormSubmit = async (values: QuoteInput) => {
    setIsSubmitting(true);
    try {
      if (editingQuote) {
        await updateQuote(editingQuote.id, values);
      } else {
        await addQuote(values);
      }
      handleCloseDialog();
    } catch (error) {
      console.error("Failed to submit quote form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (quoteId: string) => {
    await deleteQuote(quoteId);
  }
  
  const handleConvertToSale = async (quoteId: string) => {
    const quote = await getQuote(quoteId);
    if (!quote) return;
    await addSaleFromQuote(quote);
  };

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="flex items-center">
          <h1 className="text-lg font-semibold md:text-2xl font-headline">Presupuestos</h1>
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
                Nuevo Presupuesto
              </span>
            </Button>
          </div>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="font-headline">Gestión de Presupuestos</CardTitle>
            <CardDescription>
              Crea, gestiona y convierte tus presupuestos en ventas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nº</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead className="hidden sm:table-cell">Estado</TableHead>
                  <TableHead className="hidden md:table-cell">Fecha</TableHead>
                  <TableHead className="hidden md:table-cell">Válido hasta</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                  <TableHead>
                    <span className="sr-only">Acciones</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                   Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell><Skeleton className="h-5 w-12" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                      <TableCell className="hidden sm:table-cell"><Skeleton className="h-6 w-24 rounded-full" /></TableCell>
                      <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-24" /></TableCell>
                      <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-24" /></TableCell>
                      <TableCell className="text-right"><Skeleton className="h-5 w-16 ml-auto" /></TableCell>
                      <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                    </TableRow>
                  ))
                ) : quotes.length > 0 ? (
                  quotes.map((quote) => (
                    <TableRow key={quote.id}>
                      <TableCell className="font-mono text-sm">{quote.quoteNumber}</TableCell>
                      <TableCell>
                        <div className="font-medium">{quote.clientName}</div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {getStatusBadge(quote.status)}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {quote.date ? format(quote.date.toDate(), 'dd/MM/yyyy') : '-'}
                      </TableCell>
                       <TableCell className="hidden md:table-cell">
                        {quote.validUntil ? format(quote.validUntil.toDate(), 'dd/MM/yyyy') : '-'}
                      </TableCell>
                      <TableCell className="text-right">${quote.total.toFixed(2)}</TableCell>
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
                            <DropdownMenuItem onClick={() => handleOpenDialog(quote)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Editar
                            </DropdownMenuItem>
                             <DropdownMenuItem onClick={() => handleConvertToSale(quote.id)}>Convertir en Venta</DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(quote.id)}>
                              <Trash2 className="mr-2 h-4 w-4" />
                              Eliminar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                      <TableCell colSpan={7} className="h-24 text-center">
                          <Alert className="max-w-md mx-auto">
                              <FileText className="h-4 w-4" />
                              <AlertTitle>No hay presupuestos todavía.</AlertTitle>
                              <AlertDescription>
                                  Crea tu primera cotización haciendo clic en "Nuevo Presupuesto".
                              </AlertDescription>
                          </Alert>
                      </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
          <CardFooter>
            <div className="text-xs text-muted-foreground">
                Mostrando <strong>{quotes.length}</strong> de <strong>{quotes.length}</strong> presupuestos
            </div>
          </CardFooter>
        </Card>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col">
          <DialogHeader>
              <DialogTitle className="font-headline">{editingQuote ? "Editar Presupuesto" : "Crear Nuevo Presupuesto"}</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto px-1">
            <QuoteForm
                onSubmit={handleFormSubmit}
                defaultValues={editingQuote}
                isSaving={isSubmitting}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
