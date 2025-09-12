
"use client";

import { PlusCircle, File, MoreHorizontal, Pencil, Trash2, ListFilter, ShoppingCart } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format } from "date-fns";
import { useSales, Sale, SaleStatus } from "@/hooks/use-sales";
import { SaleForm, SaleFormValues } from "./sale-form";


const statusTranslations: Record<SaleStatus, string> = {
  completed: "Realizada",
  pending: "Pendiente",
  cancelled: "Cancelada",
};

export default function SalesPage() {
  const { sales, loading, addSale, updateSale, deleteSale } = useSales();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);

  const getStatusBadge = (status: SaleStatus) => {
    switch (status) {
      case 'completed':
        return <Badge variant="secondary">{statusTranslations[status]}</Badge>;
      case 'pending':
        return <Badge variant="outline">{statusTranslations[status]}</Badge>;
      case 'cancelled':
        return <Badge variant="destructive">{statusTranslations[status]}</Badge>;
      default:
        return <Badge>{statusTranslations[status]}</Badge>;
    }
  }

  const handleOpenDialog = (sale?: Sale) => {
    setEditingSale(sale || null);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setEditingSale(null);
    setIsDialogOpen(false);
  }

  const handleFormSubmit = async (values: SaleFormValues) => {
    setIsSubmitting(true);
    try {
      if (editingSale) {
        await updateSale(editingSale.id, values);
      } else {
        await addSale(values);
      }
      handleCloseDialog();
    } catch (error) {
      console.error("Failed to submit sale form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (saleId: string) => {
    await deleteSale(saleId);
  }

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="flex items-center">
          <div className="ml-auto flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1">
                  <ListFilter className="h-3.5 w-3.5" />
                  <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                    Filtrar por Estado
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Filtrar por estado</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem checked>
                  Realizada
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem>Pendiente</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem>
                  Cancelada
                </DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button size="sm" variant="outline" className="h-8 gap-1">
              <File className="h-3.5 w-3.5" />
              <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                Exportar
              </span>
            </Button>
            <Button size="sm" className="h-8 gap-1" onClick={() => handleOpenDialog()}>
              <PlusCircle className="h-3.5 w-3.5" />
              <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                Nueva Venta
              </span>
            </Button>
          </div>
        </div>
        <Tabs defaultValue="month">
          <div className="flex items-center">
            <TabsList>
              <TabsTrigger value="week">Semana</TabsTrigger>
              <TabsTrigger value="month">Mes</TabsTrigger>
              <TabsTrigger value="year">Año</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="month">
            <Card>
              <CardHeader>
                <CardTitle className="font-headline">Ventas</CardTitle>
                <CardDescription>
                  Gestiona tus ventas y visualiza el rendimiento.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cliente</TableHead>
                      <TableHead className="hidden sm:table-cell">Estado</TableHead>
                      <TableHead className="hidden md:table-cell">Fecha</TableHead>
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
                          <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                          <TableCell className="hidden sm:table-cell"><Skeleton className="h-5 w-24" /></TableCell>
                          <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-24" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-5 w-16 ml-auto" /></TableCell>
                          <TableCell><Skeleton className="h-5 w-8" /></TableCell>
                        </TableRow>
                      ))
                    ) : sales.length > 0 ? (
                      sales.map((sale) => (
                        <TableRow key={sale.id}>
                          <TableCell>
                            <div className="font-medium">{sale.clientName}</div>
                            <div className="hidden text-sm text-muted-foreground md:inline">
                              ID: {sale.clientId.substring(0, 7)}...
                            </div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            {getStatusBadge(sale.status)}
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            {sale.date ? format(sale.date.toDate(), 'dd/MM/yyyy') : '-'}
                          </TableCell>
                          <TableCell className="text-right">${sale.total.toFixed(2)}</TableCell>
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
                                <DropdownMenuItem onClick={() => handleOpenDialog(sale)}>
                                  <Pencil className="mr-2 h-4 w-4" />
                                  Editar
                                </DropdownMenuItem>
                                <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(sale.id)}>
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
                          <TableCell colSpan={5} className="h-24 text-center">
                              <Alert className="max-w-md mx-auto">
                                  <ShoppingCart className="h-4 w-4" />
                                  <AlertTitle>No hay ventas todavía.</AlertTitle>
                                  <AlertDescription>
                                      Registra tu primera venta haciendo clic en "Nueva Venta".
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
                    Mostrando <strong>{sales.length}</strong> de <strong>{sales.length}</strong> ventas
                </div>
              </CardFooter>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col">
          <DialogHeader>
              <DialogTitle className="font-headline">{editingSale ? "Editar Venta" : "Crear Nueva Venta"}</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto px-1">
            <SaleForm
                onSubmit={handleFormSubmit}
                defaultValues={editingSale}
                isSaving={isSubmitting}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
