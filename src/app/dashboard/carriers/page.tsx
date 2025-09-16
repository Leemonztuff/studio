
"use client";

import { PlusCircle, File, MoreHorizontal, Pencil, Trash2, Truck, Search } from "lucide-react";
import { useState, useMemo } from "react";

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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useCarriers, Carrier } from "@/hooks/use-carriers";
import { CarrierForm, CarrierFormValues } from "./carrier-form";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";

export default function CarriersPage() {
  const { carriers, loading, addCarrier, updateCarrier, deleteCarrier } = useCarriers();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingCarrier, setEditingCarrier] = useState<Carrier | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const handleOpenDialog = (carrier?: Carrier) => {
    setEditingCarrier(carrier || null);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setEditingCarrier(null);
    setIsDialogOpen(false);
  }

  const handleFormSubmit = async (values: CarrierFormValues) => {
    setIsSubmitting(true);
    try {
      if (editingCarrier) {
        await updateCarrier(editingCarrier.id, values);
      } else {
        await addCarrier(values);
      }
      handleCloseDialog();
    } catch (error) {
      console.error("Failed to submit carrier form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (carrierId: string) => {
    await deleteCarrier(carrierId);
  }

  const filteredCarriers = useMemo(() => {
    if (!searchTerm) return carriers;
    return carriers.filter(carrier => 
      carrier.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      carrier.email?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [carriers, searchTerm]);

  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">Empresas de Transporte</h1>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant="outline" className="h-8 gap-1">
            <File className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
              Exportar
            </span>
          </Button>
          <Button size="sm" className="h-8 gap-1" onClick={() => handleOpenDialog()}>
            <PlusCircle className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
              Añadir Transportista
            </span>
          </Button>
        </div>
      </div>
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
            <div>
                <CardTitle className="font-headline">Lista de Transportistas</CardTitle>
                <CardDescription>
                    Gestiona las empresas de transporte con las que trabajas.
                </CardDescription>
            </div>
            <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    type="search"
                    placeholder="Buscar por nombre..."
                    className="w-full md:w-[300px] pl-8"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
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
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-40" /></TableCell>
                    <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-8" /></TableCell>
                  </TableRow>
                ))
              ) : filteredCarriers.length > 0 ? (
                filteredCarriers.map((carrier) => (
                  <TableRow key={carrier.id}>
                    <TableCell className="font-medium">{carrier.name}</TableCell>
                    <TableCell>{carrier.email || '-'}</TableCell>
                    <TableCell className="hidden md:table-cell">{carrier.phone || '-'}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      {carrier.createdAt ? format(carrier.createdAt.toDate(), 'dd/MM/yyyy') : '-'}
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
                            <DropdownMenuItem onClick={() => handleOpenDialog(carrier)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(carrier.id)}>
                              <Trash2 className="mr-2 h-4 w-4" />
                              Eliminar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">
                     <Alert className="max-w-md mx-auto">
                        <Truck className="h-4 w-4" />
                        <AlertTitle>No se encontraron transportistas.</AlertTitle>
                        <AlertDescription>
                            {searchTerm ? 'Intenta con otro término de búsqueda.' : 'Añade tu primer transportista para empezar a gestionar tus envíos.'}
                        </AlertDescription>
                    </Alert>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
        <CardFooter>
          <div className="text-xs text-muted-foreground">
            Mostrando <strong>{filteredCarriers.length}</strong> de <strong>{carriers.length}</strong> transportistas
          </div>
        </CardFooter>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
              <DialogTitle className="font-headline">{editingCarrier ? "Editar Transportista" : "Crear Nuevo Transportista"}</DialogTitle>
          </DialogHeader>
          <CarrierForm
              onSubmit={handleFormSubmit}
              defaultValues={editingCarrier}
              isSaving={isSubmitting}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
