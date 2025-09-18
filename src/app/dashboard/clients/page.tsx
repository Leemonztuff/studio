
"use client";

import { PlusCircle, File, MoreHorizontal, Pencil, Trash2, Users, AlertCircle, Search, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useClients, Client } from "@/hooks/use-clients";
import { ClientForm, ClientFormValues } from "./client-form";
import { CuitLookupForm, CuitData } from "./cuit-lookup-form";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { DashboardPage } from "@/components/dashboard-page";
import { useCompany } from "@/hooks/use-company";

export default function ClientsPage() {
  const { clients, loading, error, addClient, updateClient, deleteClient } = useClients();
  const { activeRole } = useCompany();
  
  const handleAdd = (values: ClientFormValues) => addClient(values);
  const handleUpdate = (values: ClientFormValues) => {
    if ('id' in values) {
      updateClient((values as Client).id, values);
    }
    return Promise.resolve(true);
  };
  
  const handleCopyPortalLink = (clientId: string) => {
    const link = `${window.location.origin}/portal/${clientId}`;
    navigator.clipboard.writeText(link);
    toast({
        title: "¡Enlace Copiado!",
        description: "El enlace del portal de pedidos del cliente ha sido copiado al portapapeles."
    });
  };

  const clientColumns = [
    { header: "Nº Cliente", accessor: (c: Client) => c.clientNumber, hiddenOnMobile: true },
    { header: "Nombre", accessor: (c: Client) => c.name },
    { header: "Email", accessor: (c: Client) => c.email || '-', hiddenOnMobile: true },
    { header: "Teléfono", accessor: (c: Client) => c.phone || '-' },
    { header: "Registrado el", accessor: (c: Client) => c.createdAt ? format(c.createdAt.toDate(), 'dd/MM/yyyy') : '-', hiddenOnMobile: true },
  ];

  const { toast } = useToast();

  return (
     <DashboardPage<Client>
      pageTitle="Clientes"
      data={clients}
      columns={clientColumns}
      loading={loading}
      error={error}
      onAdd={handleAdd}
      onUpdate={handleUpdate}
      onDelete={(client) => deleteClient(client.id)}
      FormComponent={ClientForm}
      formDialogProps={{
        title: { add: "Añadir Cliente", edit: "Editar Cliente" },
        description: { add: "Completa los datos para crear un nuevo cliente.", edit: "Modifica los datos del cliente." },
        className: "sm:max-w-xl"
      }}
      searchPlaceholder="Buscar por nombre..."
      searchKey="name"
      emptyState={{
        Icon: Users,
        title: "No se encontraron clientes.",
        description: "Añade tu primer cliente para empezar a gestionar tus ventas.",
      }}
      permissions={{
          write: ['admin', 'salesperson'],
          delete: ['admin']
      }}
      activeRole={activeRole}
    >
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" className="h-8 gap-1">
                    <Search className="h-3.5 w-3.5" />
                    <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                    Buscar por CUIT
                    </span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
                <CuitLookupForm onDataFound={() => {}} />
            </DropdownMenuContent>
        </DropdownMenu>

    </DashboardPage>
  );
}

    