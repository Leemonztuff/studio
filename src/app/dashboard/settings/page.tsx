import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { UserPlus, Building, KeyRound } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function SettingsPage() {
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
    </div>
  );
}
