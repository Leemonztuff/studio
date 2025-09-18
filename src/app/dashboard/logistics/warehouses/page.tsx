
"use client";

import { Warehouse, Link as LinkIcon } from "lucide-react";
import { format, add } from "date-fns";
import { useWarehouses, type Warehouse as WarehouseType } from "@/hooks/use-warehouses";
import { WarehouseForm, WarehouseFormValues } from "./warehouse-form";
import { DashboardPage } from "@/components/dashboard-page";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useState } from 'react';
import { useCompany } from "@/hooks/use-company";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { generateWarehouseCountLink } from "./actions";

export default function WarehousesPage() {
  const { warehouses, loading, error, addWarehouse, updateWarehouse, deleteWarehouse } = useWarehouses();
  const { activeCompany, activeRole } = useCompany();
  const { toast } = useToast();
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [generatedLink, setGeneratedLink] = useState("");
  const [linkExpiry, setLinkExpiry] = useState("");

  const handleGenerateLink = async (warehouse: WarehouseType) => {
    if (!activeCompany) return;
    
    try {
        const { link } = await generateWarehouseCountLink({ companyId: activeCompany.id, warehouseId: warehouse.id });
        setGeneratedLink(link);
        setLinkExpiry(add(new Date(), { hours: 1 }).toLocaleString());
        setIsLinkDialogOpen(true);
    } catch(err) {
        toast({
            title: "Error al generar enlace",
            description: "No se pudo crear el enlace de conteo. Intente de nuevo.",
            variant: "destructive"
        });
    }
  };
  
  const handleCopyLink = () => {
    navigator.clipboard.writeText(generatedLink);
    toast({
        title: "¡Enlace Copiado!",
        description: "El enlace para el conteo de inventario ha sido copiado al portapapeles."
    });
  }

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
    return Promise.resolve(true);
  };
  
  const renderCustomActions = (item: WarehouseType) => (
    <DropdownMenuItem onSelect={(e) => { e.preventDefault(); handleGenerateLink(item); }}>
      <LinkIcon className="mr-2 h-4 w-4" />
      Generar Link de Conteo
    </DropdownMenuItem>
  );

  return (
    <>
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
        renderActions={renderCustomActions}
        activeRole={activeRole}
      />

      <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
        <DialogContent className="sm:max-w-xl">
            <DialogHeader>
                <DialogTitle>Enlace de Conteo Público</DialogTitle>
                <DialogDescription>
                    Comparte este enlace con el personal encargado. El enlace es temporal y expirará en 1 hora ({linkExpiry}).
                </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
                 <div className="space-y-2">
                    <Label htmlFor="inventory-link">Enlace para Conteo</Label>
                    <Input id="inventory-link" readOnly value={generatedLink} />
                 </div>
                 <Button onClick={handleCopyLink} className="w-full">Copiar Enlace</Button>
            </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
