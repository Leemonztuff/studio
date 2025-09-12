
"use client";

import { MoreHorizontal, Rocket, PackageSearch, Pencil, File } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useShipments, Shipment, ShipmentStatus, ShipmentUpdateInput } from "@/hooks/use-shipments";
import { format } from "date-fns";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { ShipmentStatusForm } from "./shipment-status-form";

const statusTranslations: Record<ShipmentStatus, string> = {
  pending: "Pendiente",
  in_transit: "En Tránsito",
  delivered: "Entregado",
  cancelled: "Cancelado",
};

const getStatusBadge = (status: ShipmentStatus) => {
    switch (status) {
        case 'delivered':
        return <Badge variant="secondary">{statusTranslations[status]}</Badge>;
        case 'in_transit':
        return <Badge className="bg-blue-500 hover:bg-blue-600">{statusTranslations[status]}</Badge>;
        case 'pending':
        return <Badge variant="outline">{statusTranslations[status]}</Badge>;
        case 'cancelled':
        return <Badge variant="destructive">{statusTranslations[status]}</Badge>;
    }
};

export default function LogisticsPage() {
  const { shipments, loading, updateShipment } = useShipments();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null);

  const handleOpenDialog = (shipment: Shipment) => {
    setSelectedShipment(shipment);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setSelectedShipment(null);
    setIsDialogOpen(false);
  }

  const handleFormSubmit = async (values: ShipmentUpdateInput) => {
    if (!selectedShipment) return;
    setIsSubmitting(true);
    try {
      await updateShipment(selectedShipment.id, values);
      handleCloseDialog();
    } catch (error) {
      console.error("Failed to submit shipment form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">Logística y Envíos</h1>
        <div className="ml-auto flex items-center gap-2">
            <Button size="sm" variant="outline" className="h-8 gap-1">
                <File className="h-3.5 w-3.5" />
                <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                    Exportar
                </span>
            </Button>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Gestión de Despachos</CardTitle>
          <CardDescription>
            Supervisa el estado de todos los envíos de mercadería a tus clientes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nº Venta</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Transporte</TableHead>
                <TableHead className="hidden md:table-cell">Nº Seguimiento</TableHead>
                <TableHead className="hidden md:table-cell">Fecha Despacho</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-28" /></TableCell>
                    <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-36" /></TableCell>
                    <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-24 rounded-full" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                  </TableRow>
                ))
              ) : shipments.length > 0 ? (
                shipments.map((shipment) => (
                  <TableRow key={shipment.id}>
                    <TableCell className="font-mono text-sm">{shipment.saleNumber}</TableCell>
                    <TableCell className="font-medium">{shipment.clientName}</TableCell>
                    <TableCell>{shipment.transportCompany}</TableCell>
                    <TableCell className="hidden md:table-cell font-mono text-xs">{shipment.trackingNumber || '-'}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      {shipment.dispatchDate ? format(shipment.dispatchDate.toDate(), 'dd/MM/yyyy') : '-'}
                    </TableCell>
                    <TableCell>{getStatusBadge(shipment.status)}</TableCell>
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
                          <DropdownMenuItem onSelect={() => handleOpenDialog(shipment)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Actualizar Estado
                          </DropdownMenuItem>
                          <DropdownMenuItem>Ver Venta</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center">
                    <Alert className="max-w-md mx-auto">
                      <PackageSearch className="h-4 w-4" />
                      <AlertTitle>No hay envíos registrados.</AlertTitle>
                      <AlertDescription>
                        Los envíos aparecerán aquí cuando se despachen desde una venta.
                      </AlertDescription>
                    </Alert>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
              <DialogTitle className="font-headline">Actualizar Envío</DialogTitle>
          </DialogHeader>
          {selectedShipment && (
            <ShipmentStatusForm
                onSubmit={handleFormSubmit}
                defaultValues={selectedShipment}
                isSaving={isSubmitting}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
