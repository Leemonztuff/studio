import { PlusCircle, File } from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function ClientsPage() {
  return (
    <div className="flex flex-col gap-4">
       <div className="flex items-center">
        <div className="ml-auto flex items-center gap-2">
            <Button size="sm" variant="outline" className="h-8 gap-1">
              <File className="h-3.5 w-3.5" />
              <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                Exportar
              </span>
            </Button>
            <Button size="sm" className="h-8 gap-1">
              <PlusCircle className="h-3.5 w-3.5" />
              <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                Añadir Cliente
              </span>
            </Button>
          </div>
      </div>
      <Tabs defaultValue="all">
        <div className="flex items-center">
          <TabsList>
            <TabsTrigger value="all">Todos</TabsTrigger>
            <TabsTrigger value="active">Activos</TabsTrigger>
            <TabsTrigger value="inactive">Inactivos</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle className="font-headline">Clientes</CardTitle>
              <CardDescription>
                Gestiona tus clientes y visualiza su historial de compras.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="hidden w-[100px] sm:table-cell">
                      <span className="sr-only">Avatar</span>
                    </TableHead>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead className="hidden md:table-cell">Última Compra</TableHead>
                    <TableHead className="hidden md:table-cell">Total Gastado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="hidden sm:table-cell">
                      <Image
                        alt="Avatar cliente"
                        className="aspect-square rounded-md object-cover"
                        height="48"
                        src="https://picsum.photos/seed/c1/48/48"
                        width="48"
                        data-ai-hint="person face"
                      />
                    </TableCell>
                    <TableCell className="font-medium">Liam Johnson</TableCell>
                    <TableCell>liam@example.com</TableCell>
                    <TableCell className="hidden md:table-cell">2023-07-12</TableCell>
                    <TableCell className="hidden md:table-cell">$250.00</TableCell>
                  </TableRow>
                   <TableRow>
                    <TableCell className="hidden sm:table-cell">
                      <Image
                        alt="Avatar cliente"
                        className="aspect-square rounded-md object-cover"
                        height="48"
                        src="https://picsum.photos/seed/c2/48/48"
                        width="48"
                        data-ai-hint="person face"
                      />
                    </TableCell>
                    <TableCell className="font-medium">Olivia Smith</TableCell>
                    <TableCell>olivia@example.com</TableCell>
                    <TableCell className="hidden md:table-cell">2023-10-04</TableCell>
                     <TableCell className="hidden md:table-cell">$150.00</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
            <CardFooter>
              <div className="text-xs text-muted-foreground">
                Mostrando <strong>1-10</strong> de <strong>32</strong> clientes
              </div>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
