
"use client";

import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { UserPlus, Building, KeyRound, AlertTriangle } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useCompany } from "@/hooks/use-company";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";


export default function SettingsPage() {
  const { resetCompanyData } = useCompany();
  const [isResetting, setIsResetting] = useState(false);
  const { toast } = useToast();

  const handleReset = async () => {
    setIsResetting(true);
    const { error } = await resetCompanyData();
    if (error) {
      toast({
        title: "Error al resetear",
        description: "No se pudieron borrar los datos de la empresa.",
        variant: "destructive",
      });
    } else {
      toast({
        title: "¡Empresa Reseteada!",
        description: "Todos los datos transaccionales han sido eliminados.",
      });
    }
    setIsResetting(false);
  }

  return (
    <div className="flex-1 space-y-6">
       <div>
        <h2 className="text-3xl font-bold tracking-tight font-headline">Ajustes</h2>
        <p className="text-muted-foreground">Gestiona la configuración de tu empresa y los miembros del equipo.</p>
      </div>
      <Separator />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <Building className="h-6 w-6"/>
            <CardTitle className="font-headline">Perfil de la Empresa</CardTitle>
          </div>
          <CardDescription>Actualiza la información de tu empresa.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="companyName">Nombre de la Empresa</Label>
              <Input id="companyName" defaultValue="Mi Pyme" />
            </div>
             <div className="space-y-2">
              <Label htmlFor="companyId">ID Fiscal</Label>
              <Input id="companyId" defaultValue="B12345678" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="address">Dirección</Label>
            <Input id="address" defaultValue="Calle Falsa 123, 28080 Madrid" />
          </div>
          <Button>Guardar Cambios</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
              <UserPlus className="h-6 w-6"/>
              <CardTitle className="font-headline">Miembros del Equipo</CardTitle>
          </div>
          <CardDescription>Invita y gestiona los roles de los miembros de tu equipo.</CardDescription>
        </CardHeader>
        <CardContent>
            <div className="flex justify-end mb-4">
                <Button>
                    <UserPlus className="mr-2 h-4 w-4" /> Invitar Miembro
                </Button>
            </div>
           <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Rol</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Admin Principal</TableCell>
                <TableCell>admin@example.com</TableCell>
                <TableCell>
                    <span className="px-2 py-1 text-xs font-semibold rounded-full bg-primary/20 text-primary-foreground">
                        Admin
                    </span>
                </TableCell>
                <TableCell className="text-right">
                    <Button variant="ghost" size="sm">Editar</Button>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

       <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <KeyRound className="h-6 w-6"/>
            <CardTitle className="font-headline">Roles y Permisos</CardTitle>
          </div>
          <CardDescription>Define qué puede hacer cada rol dentro de la aplicación.</CardDescription>
        </CardHeader>
        <CardContent>
            <p className="text-sm text-muted-foreground">
                La gestión de roles se realizará mediante Custom Claims en Firebase. Aquí podrías visualizar los permisos de cada rol.
            </p>
        </CardContent>
      </Card>

       <Card className="border-destructive">
        <CardHeader>
            <div className="flex items-center gap-3 text-destructive">
                <AlertTriangle className="h-6 w-6"/>
                <CardTitle className="font-headline">Zona de Peligro</CardTitle>
            </div>
        </CardHeader>
        <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
                Estas acciones son irreversibles. Por favor, asegúrate de que sabes lo que estás haciendo.
            </p>
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button variant="destructive">Resetear Datos de la Empresa</Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                    <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Esta acción no se puede deshacer. Se borrarán permanentemente todos los datos de la empresa activa, incluyendo clientes, productos, ventas, compras y cualquier otro registro. Tu usuario y la configuración de la empresa se mantendrán.
                    </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={handleReset} disabled={isResetting}>
                        {isResetting ? "Reseteando..." : "Sí, entiendo las consecuencias, borrar todo"}
                    </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}
