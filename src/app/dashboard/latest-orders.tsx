
"use client";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { format } from "date-fns";
import { Order } from "@/hooks/use-orders";
import { FileText } from "lucide-react";

interface LatestOrdersProps {
  orders: Order[];
  loading: boolean;
}

const getStatusBadge = (status: Order['status']) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary">Pendiente</Badge>;
      case "completed":
        return <Badge>Completado</Badge>;
      case "cancelled":
        return <Badge variant="destructive">Anulado</Badge>;
      default:
        return <Badge variant="outline">Desconocido</Badge>;
    }
};

export function LatestOrders({ orders, loading }: LatestOrdersProps) {
  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <Alert>
        <FileText className="h-4 w-4" />
        <AlertTitle>No hay pedidos recientes.</AlertTitle>
        <AlertDescription>
          Cuando se creen nuevos pedidos, aparecerán aquí.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Cliente</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead>Fecha</TableHead>
          <TableHead className="text-right">Total</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => (
          <TableRow key={order.id}>
            <TableCell>
              <div className="font-medium">{order.clientName}</div>
              <div className="hidden text-sm text-muted-foreground md:inline">
                {order.orderNumber}
              </div>
            </TableCell>
            <TableCell>{getStatusBadge(order.status)}</TableCell>
            <TableCell>{format(order.date.toDate(), "dd/MM/yyyy")}</TableCell>
            <TableCell className="text-right">${order.total.toFixed(2)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

