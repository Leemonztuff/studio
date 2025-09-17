
"use client";

import { Factory, MoreHorizontal, Pencil, Trash2, Rocket, AlertCircle, Play, CheckCircle2, Ban } from "lucide-react";
import { useState } from "react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useWorkOrders, WorkOrder } from "@/hooks/use-work-orders";
import { DashboardPage } from "@/components/dashboard-page";
import { WorkOrderForm, WorkOrderFormValues } from "./work-order-form";

export default function WorkOrdersPage() {
  const { workOrders, loading, error, addWorkOrder, updateWorkOrderStatus, deleteItem } = useWorkOrders();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WorkOrder | null>(null);

  const handleFormSubmit = async (values: WorkOrderFormValues) => {
    await addWorkOrder(values);
    return true; // Indicates success
  };

  const handleUpdate = async (values: WorkOrderFormValues) => {
    // While we don't have a direct "update" for the whole WO, 
    // this keeps the DashboardPage component happy.
    // Status updates are handled separately.
    return Promise.resolve(true);
  }
  
  const handleUpdateStatus = async (id: string, status: WorkOrder['status']) => {
    await updateWorkOrderStatus(id, status);
  };

  const getStatusBadge = (status: WorkOrder['status']) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary"><Play className="mr-1 h-3 w-3"/>Pendiente</Badge>;
      case "in_process":
        return <Badge style={{backgroundColor: 'hsl(var(--accent))'}}><Rocket className="mr-1 h-3 w-3"/>En Proceso</Badge>;
      case "completed":
        return <Badge><CheckCircle2 className="mr-1 h-3 w-3"/>Completada</Badge>;
      case "cancelled":
        return <Badge variant="destructive"><Ban className="mr-1 h-3 w-3"/>Anulada</Badge>;
    }
  };

  const workOrderColumns = [
    { header: "Número", accessor: (wo: WorkOrder) => wo.workOrderNumber },
    { header: "Descripción", accessor: (wo: WorkOrder) => wo.description, hiddenOnMobile: true },
    { header: "Estado", accessor: (wo: WorkOrder) => getStatusBadge(wo.status) },
    { header: "Fecha", accessor: (wo: WorkOrder) => format(wo.date.toDate(), 'dd/MM/yyyy'), hiddenOnMobile: true },
  ];

  const renderActions = (wo: WorkOrder) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button aria-haspopup="true" size="icon" variant="ghost">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Acciones</DropdownMenuLabel>
        {wo.status === 'pending' && (
             <DropdownMenuItem onClick={() => handleUpdateStatus(wo.id, 'in_process')}>
                <Play className="mr-2 h-4 w-4" />
                Iniciar Producción
            </DropdownMenuItem>
        )}
        {wo.status === 'in_process' && (
             <DropdownMenuItem onClick={() => handleUpdateStatus(wo.id, 'completed')}>
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Marcar como Completada
            </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => deleteItem(wo.id)} className="text-destructive">
          <Trash2 className="mr-2 h-4 w-4" />
          Eliminar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
     <DashboardPage<WorkOrder>
      pageTitle="Órdenes de Trabajo"
      data={workOrders}
      columns={[...workOrderColumns, { header: "Acciones", accessor: (wo) => renderActions(wo), hiddenOnMobile: true }]}
      loading={loading}
      error={error}
      onAdd={handleFormSubmit}
      onUpdate={handleUpdate}
      onDelete={(wo) => deleteItem(wo.id)}
      FormComponent={WorkOrderForm}
      formDialogProps={{
        title: { add: "Crear Orden de Trabajo", edit: "Editar Orden de Trabajo" },
        description: { 
            add: "Define los materiales de origen y el producto resultante para una orden de producción.", 
            edit: "Modifica los detalles de la orden de trabajo."
        },
        className: "sm:max-w-3xl max-h-[90vh] flex flex-col"
      }}
      searchPlaceholder="Buscar por descripción..."
      searchKey="description"
      emptyState={{
        Icon: Factory,
        title: "No hay órdenes de trabajo.",
        description: "Crea tu primera orden para gestionar la producción y transformación de inventario.",
      }}
    />
  );
}
