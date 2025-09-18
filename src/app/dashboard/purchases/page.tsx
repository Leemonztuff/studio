
"use client";

import { PlusCircle, File, MoreHorizontal, Pencil, Trash2, ShoppingCartIcon, AlertCircle } from "lucide-react";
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
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { usePurchases, Purchase } from "@/hooks/use-purchases";
import { PurchaseForm, PurchaseFormValues } from "./purchase-form";
import { DashboardPage } from "@/components/dashboard-page";
import { useCompany } from "@/hooks/use-company";

export default function PurchasesPage() {
  const { purchases, loading, error, addPurchase, updatePurchase, deletePurchase } = usePurchases();
  const { activeRole } = useCompany();

  const purchaseColumns = [
    { header: "Compra N°", accessor: (p: Purchase) => p.purchaseNumber, hiddenOnMobile: true },
    { header: "Proveedor", accessor: (p: Purchase) => p.supplierName },
    { header: "Estado", accessor: (p: Purchase) => getStatusBadge(p.status) },
    { header: "Fecha", accessor: (p: Purchase) => format(p.date.toDate(), 'dd/MM/yyyy'), hiddenOnMobile: true },
    { header: "Total", accessor: (p: Purchase) => `$${p.total.toFixed(2)}`, isNumeric: true },
  ];

  const handleAdd = (values: PurchaseFormValues) => addPurchase(values);
  const handleUpdate = (values: PurchaseFormValues) => {
    if ('id' in values) {
      updatePurchase((values as Purchase).id, values);
    }
    return Promise.resolve(true);
  };
  
  const getStatusBadge = (status: Purchase['status']) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary">Pendiente</Badge>;
      case "received":
        return <Badge>Recibida</Badge>;
      case "cancelled":
        return <Badge variant="destructive">Anulada</Badge>;
      default:
        return <Badge variant="outline">Desconocido</Badge>;
    }
  };

  return (
    <DashboardPage<Purchase>
      pageTitle="Compras"
      data={purchases}
      columns={purchaseColumns}
      loading={loading}
      error={error}
      onAdd={handleAdd}
      onUpdate={handleUpdate}
      onDelete={(purchase) => deletePurchase(purchase.id)}
      FormComponent={PurchaseForm}
      formDialogProps={{
        title: { add: "Registrar Compra", edit: "Editar Compra" },
        description: { add: "Completa los datos para registrar una nueva compra.", edit: "Modifica los datos de la compra." },
        className: "sm:max-w-4xl max-h-[90vh] flex flex-col"
      }}
      searchPlaceholder="Buscar por proveedor..."
      searchKey="supplierName"
      emptyState={{
        Icon: ShoppingCartIcon,
        title: "No se encontraron compras.",
        description: "Añade tu primera compra para empezar a controlar tus gastos e inventario.",
      }}
      permissions={{
        write: ['admin', 'accountant'],
        delete: ['admin']
      }}
      activeRole={activeRole}
    />
  );
}

    