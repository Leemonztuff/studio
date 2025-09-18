
"use client";

import { PlusCircle, File, MoreHorizontal, Pencil, Trash2, ShoppingCart, AlertCircle, Rocket, FileText, Printer, ChevronRight } from "lucide-react";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrders, Order } from "@/hooks/use-orders";
import { useDeliveryNotes } from "@/hooks/use-delivery-notes";
import { useInvoices } from "@/hooks/use-invoices";
import { OrderForm, OrderFormValues } from "./order-form";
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
import { PrintActionButton } from "@/components/print-action-button";
import { useProformas } from "@/hooks/use-proformas";
import { AdvanceProformaForm, AdvanceProformaFormValues } from "./advance-proforma-form";
import { WarehouseSelectionForm } from "./warehouse-selection-form";

export default function OrdersPage() {
  const { orders, loading, error, addOrder, updateOrder, deleteOrder } = useOrders();
  const { createDeliveryNoteFromOrder } = useDeliveryNotes();
  const { createInvoiceFromOrder } = useInvoices();
  const { createAdvanceProformaFromOrder } = useProformas();
  
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isAdvanceFormOpen, setIsAdvanceFormOpen] = useState(false);
  const [isWarehouseFormOpen, setIsWarehouseFormOpen] = useState(false); // NEW
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(false);

  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [orderForAdvance, setOrderForAdvance] = useState<Order | null>(null);
  const [orderForDelivery, setOrderForDelivery] = useState<Order | null>(null); // NEW

  const { toast } = useToast();

  const handleOpenForm = (order?: Order) => {
    setEditingOrder(order || null);
    setIsFormOpen(true);
  };
  
  const handleCloseForm = () => {
    setEditingOrder(null);
    setIsFormOpen(false);
  }

  const handleOpenAdvanceForm = (order: Order) => {
    setOrderForAdvance(order);
    setIsAdvanceFormOpen(true);
  };

  const handleCloseAdvanceForm = () => {
    setOrderForAdvance(null);
    setIsAdvanceFormOpen(false);
  };
  
  const handleOpenWarehouseForm = (order: Order) => { // NEW
    setOrderForDelivery(order);
    setIsWarehouseFormOpen(true);
  };

  const handleCloseWarehouseForm = () => { // NEW
    setOrderForDelivery(null);
    setIsWarehouseFormOpen(false);
  };

  const handleDirectInvoice = async (order: Order) => {
    if (order.status !== "pending") {
      toast({
        title: "Acción no permitida",
        description: "Solo se pueden facturar directamente notas de pedido pendientes.",
        variant: "destructive"
      });
      return;
    }
    setIsCreatingInvoice(true);
    try {
      await createInvoiceFromOrder(order.id);
    } catch (error) {
      console.error("Failed to create direct invoice:", error);
    } finally {
      setIsCreatingInvoice(false);
    }
  };

  const handleFormSubmit = async (values: OrderFormValues) => {
    setIsSubmitting(true);
    try {
      if (editingOrder) {
        await updateOrder(editingOrder.id, values);
      } else {
        await addOrder(values);
      }
      handleCloseForm();
    } catch (error) {
      console.error("Failed to submit order form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdvanceFormSubmit = async (values: AdvanceProformaFormValues) => {
    if (!orderForAdvance) return;
    setIsSubmitting(true);
    try {
      const advance = values.type === 'percentage'
        ? { type: 'percentage' as const, value: values.percentage! }
        : { type: 'fixed' as const, value: values.amount! };
      
      await createAdvanceProformaFromOrder(orderForAdvance, advance);
      handleCloseAdvanceForm();
    } catch (error) {
       console.error("Failed to submit advance proforma form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (orderId: string) => {
    await deleteOrder(orderId);
  };

  const handleWarehouseSelectionSubmit = async (warehouseId: string) => { // NEW
    if (!orderForDelivery) return;
    
    if (orderForDelivery.status !== "pending") {
      toast({
        title: "Acción no permitida",
        description: "Solo se pueden generar remitos de notas de pedido pendientes.",
        variant: "destructive"
      });
      return;
    }
    
    setIsSubmitting(true);
    try {
      await createDeliveryNoteFromOrder(orderForDelivery, warehouseId);
      handleCloseWarehouseForm();
    } catch (error) {
      console.error("Failed to create delivery note:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadge = (status: Order['status']) => {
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
         <Card key={i} className="md:hidden">
          <CardContent className="p-4">
            <div className="flex justify-between">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-5 w-8" />
            </div>
            <Skeleton className="h-4 w-32 mt-2" />
            <div className="flex justify-between items-center mt-4 text-sm text-muted-foreground">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-16" />
            </div>
          </CardContent>
        </Card>
      ));
    }

    if (error) {
      return (
        <Card className="md:hidden">
          <CardContent className="p-4">
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>
                No se pudieron cargar las notas de pedido.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      );
    }
    
    if (orders.length === 0) {
      return (
        <Card className="md:hidden">
          <CardContent className="p-4 text-center">
            <Alert>
              <FileText className="h-4 w-4" />
              <AlertTitle>No hay notas de pedido todavía.</AlertTitle>
              <AlertDescription>
                Crea tu primera nota de pedido para empezar a gestionar tus ventas.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      );
    }

    return orders.map((order) => (
        <Card key={order.id} className="md:hidden">
            <CardContent className="p-4">
                <div className="flex justify-between items-start">
                    <div>
                        <p className="font-semibold">{order.orderNumber}</p>
                        <p className="text-sm text-muted-foreground">{order.clientName}</p>
                    </div>
                    {renderDropdownMenu(order)}
                </div>
                <div className="flex justify-between items-center mt-4 text-sm">
                    {getStatusBadge(order.status)}
                    <div className="text-right">
                        <p className="font-medium">${order.total.toFixed(2)}</p>
                        <p className="text-xs text-muted-foreground">{format(order.date.toDate(), 'dd/MM/yyyy')}</p>
                    </div>
                </div>
            </CardContent>
        </Card>
    ));
  };

  const renderDropdownMenu = (order: Order) => (
     <DropdownMenu>
        <DropdownMenuTrigger asChild>
        <Button aria-haspopup="true" size="icon" variant="ghost">
            <MoreHorizontal className="h-4 w-4" />
            <span className="sr-only">Toggle menu</span>
        </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
        <DropdownMenuLabel>Acciones</DropdownMenuLabel>
        <DropdownMenuItem onClick={() => handleOpenForm(order)}>
            <Pencil className="mr-2 h-4 w-4" />
            Editar
        </DropdownMenuItem>
        <PrintActionButton documentType="orders" documentId={order.id} />
        <DropdownMenuSeparator />
        {order.status === 'pending' && (
            <>
            <DropdownMenuItem onClick={() => handleDirectInvoice(order)} disabled={isCreatingInvoice}>
                <FileText className="mr-2 h-4 w-4" />
                {isCreatingInvoice ? "Facturando..." : "Facturar Directamente"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleOpenAdvanceForm(order)}>
                <FileText className="mr-2 h-4 w-4" />
                Generar Proforma de Anticipo
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleOpenWarehouseForm(order)}>
                <Rocket className="mr-2 h-4 w-4" />
                Generar Remito
            </DropdownMenuItem>
            </>
        )}
        <DropdownMenuSeparator />
        <AlertDialog>
            <AlertDialogTrigger asChild>
            <button className="relative flex cursor-default select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 w-full text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                Anular
            </button>
            </AlertDialogTrigger>
            <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                <AlertDialogDescription>
                Esta acción no se puede deshacer. Se anulará la nota de pedido y se liberará el stock comprometido.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={() => updateOrder(order.id, { ...order, status: 'cancelled' })} className="bg-destructive hover:bg-destructive/90">
                Sí, anular
                </AlertDialogAction>
            </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>

        </DropdownMenuContent>
    </DropdownMenu>
  );


  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">Notas de Pedido</h1>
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
              Añadir Nota de Pedido
            </span>
          </Button>
        </div>
      </div>
      <Card className="hidden md:block">
        <CardHeader>
          <CardTitle className="font-headline">Tus Notas de Pedido</CardTitle>
          <CardDescription>
            Crea presupuestos y ofertas para tus clientes antes de facturar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Número</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-8" /></TableCell>
                  </TableRow>
                ))
              ) : error ? (
                 <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center">
                    <Alert variant="destructive" className="max-w-md mx-auto">
                      <AlertCircle className="h-4 w-4" />
                      <AlertTitle>Error al cargar los datos</AlertTitle>
                      <AlertDescription>
                        No se pudieron cargar las notas de pedido. Por favor, intenta de nuevo más tarde.
                      </AlertDescription>
                    </Alert>
                  </TableCell>
                </TableRow>
              ) : orders.length > 0 ? (
                orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-medium">{order.orderNumber}</TableCell>
                    <TableCell>{order.clientName}</TableCell>
                    <TableCell>{getStatusBadge(order.status)}</TableCell>
                    <TableCell>
                      {format(order.date.toDate(), 'dd/MM/yyyy')}
                    </TableCell>
                    <TableCell>${order.total.toFixed(2)}</TableCell>
                    <TableCell>
                      {renderDropdownMenu(order)}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                 <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                    <Alert className="max-w-md mx-auto">
                        <FileText className="h-4 w-4" />
                        <AlertTitle>No hay notas de pedido todavía.</AlertTitle>
                        <AlertDescription>
                        Crea tu primera nota de pedido para empezar a gestionar tus ventas.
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
            Mostrando <strong>{orders.length}</strong> de <strong>{orders.length}</strong> notas de pedido
          </div>
        </CardFooter>
      </Card>
      
      {/* Mobile View */}
      <div className="grid gap-4 md:hidden">
        {renderContent()}
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-headline">{editingOrder ? "Editar Nota de Pedido" : "Crear Nueva Nota de Pedido"}</DialogTitle>
             <DialogDescription>
              {editingOrder ? "Modifica los detalles de la nota de pedido." : "Completa el formulario para crear una nueva nota de pedido."}
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-y-auto px-1">
            <OrderForm
              onSubmit={handleFormSubmit}
              defaultValues={editingOrder}
              isSaving={isSubmitting}
            />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isAdvanceFormOpen} onOpenChange={handleCloseAdvanceForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-headline">Generar Proforma de Anticipo</DialogTitle>
            <DialogDescription>
              Define el porcentaje o monto fijo para el pago por adelantado.
            </DialogDescription>
          </DialogHeader>
          <AdvanceProformaForm
            onSubmit={handleAdvanceFormSubmit}
            isSaving={isSubmitting}
            orderTotal={orderForAdvance?.total || 0}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={isWarehouseFormOpen} onOpenChange={handleCloseWarehouseForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-headline">Seleccionar Almacén de Origen</DialogTitle>
            <DialogDescription>
              Elige el depósito desde el cual se despacharán los productos para este remito.
            </DialogDescription>
          </DialogHeader>
          <WarehouseSelectionForm
            onSubmit={handleWarehouseSelectionSubmit}
            isSaving={isSubmitting}
          />
        </DialogContent>
      </Dialog>

    </>
  );
}
