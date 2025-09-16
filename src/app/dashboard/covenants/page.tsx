
"use client";

import { Handshake } from "lucide-react";
import { format } from "date-fns";
import { useCovenants, Covenant, CovenantFormValues } from "@/hooks/use-covenants";
import { CovenantForm } from "./covenant-form";
import { DashboardPage } from "@/components/dashboard-page";

export default function CovenantsPage() {
  const { covenants, loading, error, addCovenant, updateCovenant, deleteCovenant } = useCovenants();

  const handleFormSubmit = async (isEditing: boolean, values: CovenantFormValues, id?: string) => {
    const cleanedValues: Partial<CovenantFormValues> = { ...values };

    if (cleanedValues.discountPercentage === '' || cleanedValues.discountPercentage === null || cleanedValues.discountPercentage === undefined || isNaN(Number(cleanedValues.discountPercentage))) {
        delete cleanedValues.discountPercentage;
    }
    if (cleanedValues.freeShippingThreshold === '' || cleanedValues.freeShippingThreshold === null || cleanedValues.freeShippingThreshold === undefined || isNaN(Number(cleanedValues.freeShippingThreshold))) {
       delete cleanedValues.freeShippingThreshold;
    }
    
    if (isEditing && id) {
        await updateCovenant(id, cleanedValues as CovenantFormValues);
    } else {
        await addCovenant(cleanedValues as CovenantFormValues);
    }
  };


  const covenantColumns = [
    { header: "Nombre", accessor: (c: Covenant) => c.name },
    { header: "Descripción", accessor: (c: Covenant) => c.description || '-', hiddenOnMobile: true },
    { header: "Creado el", accessor: (c: Covenant) => c.createdAt ? format(c.createdAt.toDate(), 'dd/MM/yyyy') : '-', hiddenOnMobile: true },
  ];

  return (
    <DashboardPage<Covenant>
      pageTitle="Convenios Comerciales"
      data={covenants}
      columns={covenantColumns}
      loading={loading}
      error={error}
      onAdd={(values) => handleFormSubmit(false, values)}
      onUpdate={(values) => handleFormSubmit(true, values, values.id)}
      onDelete={(covenant) => deleteCovenant(covenant.id)}
      FormComponent={CovenantForm}
      formDialogProps={{
        title: { add: "Añadir Convenio", edit: "Editar Convenio" },
        description: { add: "Define las reglas de negocio, precios y promociones para este acuerdo comercial.", edit: "Modifica los detalles del convenio." },
        className: "sm:max-w-2xl"
      }}
      searchPlaceholder="Buscar por nombre..."
      searchKey="name"
      emptyState={{
        Icon: Handshake,
        title: "No hay convenios creados.",
        description: "Crea tu primer convenio para definir acuerdos comerciales con tus clientes.",
      }}
    />
  );
}
