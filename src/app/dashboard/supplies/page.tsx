
"use client";

import { FlaskConical } from "lucide-react";
import Image from "next/image";
import { useSupplies, Supply, SupplyFormValues } from "@/hooks/use-supplies";
import { SupplyForm } from "./supply-form";
import { DashboardPage } from "@/components/dashboard-page";

export default function SuppliesPage() {
  const { supplies, loading, error, addSupply, updateSupply, deleteSupply } = useSupplies();

  const handleAdd = (values: SupplyFormValues) => addSupply(values);
  const handleUpdate = (values: SupplyFormValues) => {
    if ('id' in values) {
      updateSupply((values as Supply).id, values);
    }
    return Promise.resolve(true); // To satisfy DashboardPage
  };
  
  const supplyColumns = [
     {
      header: "Imagen",
      accessor: (s: Supply) => (
        <Image
          alt={s.name}
          className="aspect-square rounded-md object-cover"
          height="40"
          src={s.imageUrl || "https://picsum.photos/seed/supply/40/40"}
          width="40"
        />
      ),
      hiddenOnMobile: true,
    },
    { header: "Nombre", accessor: (s: Supply) => s.name },
    { header: "Costo", accessor: (s: Supply) => `$${(s.cost || 0).toFixed(2)}`, isNumeric: true },
    { header: "Stock Total", accessor: (s: Supply) => s.stockTracking ? Object.values(s.stock || {}).reduce((a, b) => a + b, 0) : "N/A", isNumeric: true, hiddenOnMobile: true },
  ];


  return (
    <DashboardPage<Supply>
      pageTitle="Insumos"
      data={supplies}
      columns={supplyColumns}
      loading={loading}
      error={error}
      onAdd={handleAdd}
      onUpdate={handleUpdate}
      onDelete={(supply) => deleteSupply(supply.id)}
      FormComponent={SupplyForm}
      formDialogProps={{
        title: { add: "Añadir Insumo", edit: "Editar Insumo" },
        description: { add: "Completa los datos para crear una nueva materia prima.", edit: "Modifica los datos del insumo." },
        className: "sm:max-w-xl max-h-[90vh] flex flex-col"
      }}
      searchPlaceholder="Buscar por nombre..."
      searchKey="name"
      emptyState={{
        Icon: FlaskConical,
        title: "No hay insumos todavía.",
        description: "Añade tus materias primas para empezar a controlar tu inventario de producción.",
      }}
    />
  );
}
