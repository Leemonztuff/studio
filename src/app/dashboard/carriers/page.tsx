
"use client";

import { Truck } from "lucide-react";
import { format } from "date-fns";
import { useCarriers, Carrier } from "@/hooks/use-carriers";
import { CarrierForm, CarrierFormValues } from "./carrier-form";
import { DashboardPage } from "@/components/dashboard-page";

export default function CarriersPage() {
  const { carriers, loading, error, addCarrier, updateCarrier, deleteCarrier } = useCarriers();

  const carrierColumns = [
    { header: "Nombre", accessor: (c: Carrier) => c.name },
    { header: "Email", accessor: (c: Carrier) => c.email || '-', hiddenOnMobile: true },
    { header: "Teléfono", accessor: (c: Carrier) => c.phone || '-' },
    { header: "Registrado el", accessor: (c: Carrier) => c.createdAt ? format(c.createdAt.toDate(), 'dd/MM/yyyy') : '-', hiddenOnMobile: true },
  ];

  const handleAdd = (values: CarrierFormValues) => addCarrier(values);
  const handleUpdate = (values: CarrierFormValues) => {
    if ('id' in values) {
      updateCarrier((values as Carrier).id, values);
    }
  };

  return (
    <DashboardPage<Carrier>
      pageTitle="Transportistas"
      data={carriers}
      columns={carrierColumns}
      loading={loading}
      error={error}
      onAdd={handleAdd}
      onUpdate={handleUpdate}
      onDelete={(carrier) => deleteCarrier(carrier.id)}
      FormComponent={CarrierForm}
      formDialogProps={{
        title: { add: "Añadir Transportista", edit: "Editar Transportista" },
        description: { add: "Completa los datos para crear un nuevo transportista.", edit: "Modifica los datos del transportista." },
        className: "sm:max-w-lg"
      }}
      searchPlaceholder="Buscar por nombre..."
      searchKey="name"
      emptyState={{
        Icon: Truck,
        title: "No se encontraron transportistas.",
        description: "Añade tu primer transportista para empezar a gestionar tus envíos.",
      }}
    />
  );
}
