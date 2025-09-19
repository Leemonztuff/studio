
"use client";

import { Truck } from "lucide-react";
import { format } from "date-fns";
import { useSuppliers, Supplier } from "@/hooks/use-suppliers";
import { SupplierForm, SupplierFormValues } from "./supplier-form";
import { DashboardPage } from "@/components/dashboard-page";
import { useCompany } from "@/hooks/use-company";

export default function SuppliersPage() {
  const { suppliers, loading, error, addSupplier, updateSupplier, deleteSupplier } = useSuppliers();
  const { activeRole } = useCompany();

  const supplierColumns = [
    { header: "Nombre", accessor: (s: Supplier) => s.name },
    { header: "Email", accessor: (s: Supplier) => s.email || '-', hiddenOnMobile: true },
    { header: "Teléfono", accessor: (s: Supplier) => s.phone || '-' },
    { header: "Registrado el", accessor: (s: Supplier) => s.createdAt ? format(s.createdAt.toDate(), 'dd/MM/yyyy') : '-', hiddenOnMobile: true },
  ];

  const handleAdd = async (values: SupplierFormValues) => {
    await addSupplier(values);
    return true;
  };
  const handleUpdate = async (values: SupplierFormValues) => {
    if ('id' in values) {
      await updateSupplier((values as Supplier).id, values);
    }
    return true;
  };

  return (
    <DashboardPage<Supplier>
      pageTitle="Proveedores"
      data={suppliers}
      columns={supplierColumns}
      loading={loading}
      error={error}
      onAdd={handleAdd}
      onUpdate={handleUpdate}
      onDelete={(supplier) => deleteSupplier(supplier.id)}
      FormComponent={SupplierForm}
      formDialogProps={{
        title: { add: "Añadir Proveedor", edit: "Editar Proveedor" },
        description: { add: "Completa los datos para crear un nuevo proveedor.", edit: "Modifica los datos del proveedor." },
        className: "sm:max-w-lg"
      }}
      searchPlaceholder="Buscar por nombre..."
      searchKey="name"
      emptyState={{
        Icon: Truck,
        title: "No se encontraron proveedores.",
        description: 'Añade tu primer proveedor para empezar a gestionar tus compras.',
      }}
      permissions={{
        write: ['admin'],
        delete: ['admin']
      }}
      activeRole={activeRole}
    />
  );
}

    