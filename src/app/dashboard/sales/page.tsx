
"use client";

import { PlusCircle, File, ListFilter } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Datos de ejemplo
const exampleSales = [
  {
    id: "1",
    client: { name: "Liam Johnson", email: "liam@example.com" },
    type: "Venta",
    status: "completed",
    date: "2023-06-23",
    amount: "$250.00",
  },
  {
    id: "2",
    client: { name: "Olivia Smith", email: "olivia@example.com" },
    type: "Venta",
    status: "pending",
    date: "2023-06-24",
    amount: "$150.00",
  },
  {
    id: "3",
    client: { name: "Noah Williams", email: "noah@example.com" },
    type: "Venta",
    status: "cancelled",
    date: "2023-06-25",
    amount: "$350.00",
  },
  {
    id: "4",
    client: { name: "Emma Brown", email: "emma@example.com" },
    type: "Venta",
    status: "completed",
    date: "2023-06-26",
    amount: "$450.00",
  },
];


export default function SalesPage() {

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'completed':
                return <Badge variant="secondary">Realizada</Badge>;
            case 'pending':
                return <Badge variant="outline">Pendiente</Badge>;
            case 'cancelled':
                return <Badge variant="destructive">Cancelada</Badge>;
            default:
                return <Badge>{status}</Badge>;
        }
    }


  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center">
        <div className="ml-auto flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 gap-1">
                <ListFilter className="h-3.5 w-3.5" />
                <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                  Filtrar por Estado
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Filtrar por estado</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem checked>
                Realizada
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem>Pendiente</DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem>
                Cancelada
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="sm" variant="outline" className="h-8 gap-1">
            <File className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
              Exportar
            </span>
          </Button>
          <Button size="sm" className="h-8 gap-1">
            <PlusCircle className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
              Nueva Venta
            </span>
          </Button>
        </div>
      </div>
      <Tabs defaultValue="month">
        <div className="flex items-center">
          <TabsList>
            <TabsTrigger value="week">Semana</TabsTrigger>
            <TabsTrigger value="month">Mes</TabsTrigger>
            <TabsTrigger value="year">Año</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="month">
          <Card>
            <CardHeader>
              <CardTitle className="font-headline">Ventas</CardTitle>
              <CardDescription>
                Gestiona tus ventas y visualiza el rendimiento.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cliente</TableHead>
                    <TableHead className="hidden sm:table-cell">Estado</TableHead>
                    <TableHead className="hidden md:table-cell">Fecha</TableHead>
                    <TableHead className="text-right">Monto</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                   {exampleSales.length > 0 ? (
                    exampleSales.map((sale) => (
                      <TableRow key={sale.id}>
                        <TableCell>
                          <div className="font-medium">{sale.client.name}</div>
                          <div className="hidden text-sm text-muted-foreground md:inline">
                            {sale.client.email}
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          {getStatusBadge(sale.status)}
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{sale.date}</TableCell>
                        <TableCell className="text-right">{sale.amount}</TableCell>
                      </TableRow>
                    ))
                   ) : (
                    <TableRow>
                        <TableCell colSpan={4} className="h-24 text-center">
                            No hay ventas para este período.
                        </TableCell>
                    </TableRow>
                   )}
                </TableBody>
              </Table>
            </CardContent>
            <CardFooter>
              <div className="text-xs text-muted-foreground">
                Mostrando <strong>1-4</strong> de <strong>4</strong> ventas
              </div>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
