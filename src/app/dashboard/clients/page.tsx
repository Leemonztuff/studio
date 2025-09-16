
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

export default function ClientsPage() {
  const { clients, loading, error, addClient, updateClient, deleteClient } = useClients();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLookupOpen, setIsLookupOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingClient, setEditingClient] = useState<Partial<ClientFormValues> | null>(null);
  const { toast } = useToast();

  const handleOpenForm = (client?: Client) => {
    setEditingClient(client || null);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setEditingClient(null);
    setIsFormOpen(false);
  }
  
  const handleLookupSuccess = (data: CuitData) => {
    setIsLookupOpen(false);
    setEditingClient({
        name: data.name,
        taxId: data.taxId,
        address: data.address,
        taxCondition: data.taxCondition
    });
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (values: ClientFormValues) => {
    setIsSubmitting(true);
    try {
      if (editingClient && 'id' in editingClient) {
        await updateClient((editingClient as Client).id, values);
      } else {
        await addClient(values);
      }
      handleCloseForm();
    } catch (error) {
      console.error("Failed to submit client form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (clientId: string) => {
    await deleteClient(clientId);
  };

  const handleCopyPortalLink = (clientId: string) => {
    const link = `${window.location.origin}/portal/${clientId}`;
    navigator.clipboard.writeText(link);
    toast({
        title: "¡Enlace Copiado!",
        description: "El enlace del portal de pedidos del cliente ha sido copiado al portapapeles."
    });
  };
  
  const renderContent = () => {
    if (loading) {
      return Array.from({ length: 3 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-5 w-20" /></TableCell>
          <TableCell><Skeleton className="h-5 w-32" /></TableCell>
          <TableCell><Skeleton className="h-5 w-40" /></TableCell>
          <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-24" /></TableCell>
          <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-8" /></TableCell>
        </TableRow>
      ));
    }

    if (error) {
      return (
        <TableRow>
          <TableCell colSpan={6} className="h-24 text-center">
            <Alert variant="destructive" className="max-w-md mx-auto">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Error al cargar los datos</AlertTitle>
              <AlertDescription>
                No se pudieron cargar los clientes. Por favor, intenta de nuevo más tarde.
              </AlertDescription>
            </Alert>
          </TableCell>
        </TableRow>
      );
    }

    if (clients.length > 0) {
      return clients.map((client) => (
        <TableRow key={client.id}>
          <TableCell className="font-mono">{client.clientNumber}</TableCell>
          <TableCell className="font-medium">{client.name}</TableCell>
          <TableCell>{client.email}</TableCell>
          <TableCell className="hidden md:table-cell">{client.phone || '-'}</TableCell>
          <TableCell className="hidden md:table-cell">
            {client.createdAt ? format(client.createdAt.toDate(), 'dd/MM/yyyy') : '-'}
          </TableCell>
            <TableCell>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button aria-haspopup="true" size="icon" variant="ghost">
                    <MoreHorizontal className="h-4 w-4" />
                    <span className="sr-only">Toggle menu</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => handleOpenForm(client)}>
                    <Pencil className="mr-2 h-4 w-4" />
                    Editar
                  </DropdownMenuItem>
                   <DropdownMenuItem onClick={() => handleCopyPortalLink(client.id)}>
                    <Copy className="mr-2 h-4 w-4" />
                    Copiar Enlace del Portal
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(client.id)}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
          </TableCell>
        </TableRow>
      ));
    }

    return (
      <TableRow>
        <TableCell colSpan={6} className="h-24 text-center">
            <Alert className="max-w-md mx-auto">
              <Users className="h-4 w-4" />
              <AlertTitle>No hay clientes todavía.</AlertTitle>
              <AlertDescription>
                  Comienza a construir tu base de clientes haciendo clic en "Añadir Cliente".
              </AlertDescription>
          </Alert>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">Clientes</h1>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant="outline" className="h-8 gap-1">
            <File className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
              Exportar
            </span>
          </Button>
           <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button size="sm" className="h-8 gap-1">
                    <PlusCircle className="h-3.5 w-3.5" />
                    <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                    Añadir Cliente
                    </span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setIsLookupOpen(true)}>
                    <Search className="mr-2 h-4 w-4" />
                    <span>Buscar por CUIT</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleOpenForm()}>
                    <Pencil className="mr-2 h-4 w-4" />
                    <span>Añadir Manualmente</span>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>

        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Clientes</CardTitle>
          <CardDescription>
            Gestiona tus clientes y visualiza su información de contacto.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nº Cliente</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="hidden md:table-cell">Teléfono</TableHead>
                <TableHead className="hidden md:table-cell">Registrado el</TableHead>
                  <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {renderContent()}
            </TableBody>
          </Table>
        </CardContent>
        <CardFooter>
          <div className="text-xs text-muted-foreground">
            Mostrando <strong>{clients.length}</strong> de <strong>{clients.length}</strong> clientes
          </div>
        </CardFooter>
      </Card>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
              <DialogTitle className="font-headline">{editingClient && 'id' in editingClient ? "Editar Cliente" : "Crear Nuevo Cliente"}</DialogTitle>
          </DialogHeader>
          <ClientForm
              onSubmit={handleFormSubmit}
              defaultValues={editingClient}
              isSaving={isSubmitting}
          />
        </DialogContent>
      </Dialog>
      
      <Dialog open={isLookupOpen} onOpenChange={setIsLookupOpen}>
          <DialogContent className="sm:max-w-md">
              <DialogHeader>
                  <DialogTitle className="font-headline">Buscar Cliente por CUIT</DialogTitle>
                  <DialogDescription>
                      Ingresa un CUIT para buscar y autocompletar los datos del cliente desde el padrón de AFIP.
                  </DialogDescription>
              </DialogHeader>
              <CuitLookupForm onDataFound={handleLookupSuccess} />
          </DialogContent>
      </Dialog>
    </>
  );
}
