
"use client";

import { Warehouse } from "lucide-react";
import { format } from "date-fns";
import { useWarehouses, type Warehouse as WarehouseType } from "@/hooks/use-warehouses";
import { WarehouseForm, WarehouseFormValues } from "./warehouse-form";
import { DashboardPage } from "@/components/dashboard-page";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function WarehousesPage() {
  const { warehouses, loading, error, addWarehouse, updateWarehouse, deleteWarehouse } = useWarehouses();

  const warehouseColumns = [
    { header: "Nombre", accessor: (w: WarehouseType) => (
      <Button variant="link" asChild className="p-0 h-auto">
        <Link href={`/dashboard/logistics/warehouses/${w.id}`} className="flex items-center gap-2">
          <span>{w.name}</span>
          {w.isDefault && <Badge variant="outline">Default</Badge>}
        </Link>
      </Button>
    )},
    { header: "Descripción", accessor: (w: WarehouseType) => w.description || '-', hiddenOnMobile: true },
    { header: "Creado el", accessor: (w: WarehouseType) => w.createdAt ? format(w.createdAt.toDate(), 'dd/MM/yyyy') : '-', hiddenOnMobile: true },
  ];

  const handleAdd = (values: WarehouseFormValues) => addWarehouse(values);
  const handleUpdate = (values: WarehouseFormValues) => {
    if ('id' in values) {
      updateWarehouse((values as WarehouseType).id, values);
    }
  };

  return (
    <DashboardPage<WarehouseType>
      pageTitle="Almacenes"
      data={warehouses}
      columns={warehouseColumns}
      loading={loading}
      error={error}
      onAdd={handleAdd}
      onUpdate={handleUpdate}
      onDelete={(warehouse) => deleteWarehouse(warehouse.id)}
      FormComponent={WarehouseForm}
      formDialogProps={{
        title: { add: "Añadir Almacén", edit: "Editar Almacén" },
        description: { add: "Completa los datos para crear un nuevo almacén o depósito.", edit: "Modifica los datos del almacén." },
        className: "sm:max-w-lg"
      }}
      searchPlaceholder="Buscar por nombre..."
      searchKey="name"
      emptyState={{
        Icon: Warehouse,
        title: "No se encontraron almacenes.",
        description: "Añade tu primer almacén para empezar a gestionar tu inventario por ubicación.",
      }}
    />
  );
}
