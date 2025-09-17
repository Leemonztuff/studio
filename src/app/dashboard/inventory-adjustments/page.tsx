
"use client";

import { Box, SlidersHorizontal } from "lucide-react";
import { format } from "date-fns";
import { useInventoryAdjustments, InventoryAdjustment } from "@/hooks/use-inventory-adjustments";
import { InventoryAdjustmentForm, InventoryAdjustmentFormValues } from "./inventory-adjustment-form";
import { DashboardPage } from "@/components/dashboard-page";

export default function InventoryAdjustmentsPage() {
  const { adjustments, loading, error, createAdjustment } = useInventoryAdjustments();

  const handleFormSubmit = async (values: InventoryAdjustmentFormValues) => {
    await createAdjustment(values);
    return true; // Indicate success for DashboardPage to close dialog
  };

  const adjustmentColumns = [
    { header: "Número", accessor: (adj: InventoryAdjustment) => adj.adjustmentNumber },
    { header: "Almacén", accessor: (adj: InventoryAdjustment) => adj.warehouseName },
    { header: "Fecha", accessor: (adj: InventoryAdjustment) => format(adj.date.toDate(), 'dd/MM/yyyy'), hiddenOnMobile: true },
    { header: "Ítems Ajustados", accessor: (adj: InventoryAdjustment) => adj.items.length, isNumeric: true },
  ];

  return (
    <DashboardPage<InventoryAdjustment>
      pageTitle="Ajustes de Inventario"
      data={adjustments}
      columns={adjustmentColumns}
      loading={loading}
      error={error}
      onAdd={handleFormSubmit}
      onUpdate={() => { /* No updates for adjustments, only creation */ }}
      onDelete={() => { /* No deletes for adjustments, only creation */ }}
      FormComponent={InventoryAdjustmentForm}
      formDialogProps={{
        title: { add: "Crear Ajuste de Inventario", edit: "" },
        description: { 
            add: "Realiza un conteo físico y registra las cantidades para ajustar tu stock.", 
            edit: ""
        },
        className: "sm:max-w-2xl"
      }}
      searchPlaceholder="Buscar por número o almacén..."
      searchKey="adjustmentNumber"
      emptyState={{
        Icon: SlidersHorizontal,
        title: "No hay ajustes de inventario.",
        description: "Crea tu primer ajuste para sincronizar tu stock físico con el del sistema.",
      }}
    />
  );
}
