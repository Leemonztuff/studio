
"use client";

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, FileWarning, Warehouse } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Invoice } from "@/hooks/use-invoices";
import type { InventoryAdjustment } from "@/hooks/use-inventory-adjustments";

interface ActionableAlertsProps {
    loading: boolean;
    overdueInvoices: Invoice[];
    pendingAdjustments: InventoryAdjustment[];
    lowStockItems: { id: string, name: string, stock: number }[];
}

export function ActionableAlerts({ loading, overdueInvoices, pendingAdjustments, lowStockItems }: ActionableAlertsProps) {

    const hasAlerts = overdueInvoices.length > 0 || pendingAdjustments.length > 0 || lowStockItems.length > 0;

    if (loading) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle className="font-headline">Acciones Requeridas</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                </CardContent>
            </Card>
        )
    }

    if (!hasAlerts) {
        return null; // Don't render the card if there are no alerts
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="font-headline text-destructive flex items-center gap-2">
                    <AlertCircle className="h-6 w-6" />
                    Acciones Requeridas
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
                {pendingAdjustments.length > 0 && (
                    <Alert variant="destructive">
                        <Warehouse className="h-4 w-4" />
                        <AlertTitle>Ajustes de Stock Pendientes</AlertTitle>
                        <AlertDescription className="flex justify-between items-center">
                            <span>Tienes {pendingAdjustments.length} ajuste(s) de inventario esperando aprobación.</span>
                            <Button variant="link" size="sm" asChild>
                                <Link href="/dashboard/notifications">Revisar</Link>
                            </Button>
                        </AlertDescription>
                    </Alert>
                )}
                {overdueInvoices.length > 0 && (
                     <Alert variant="destructive">
                        <FileWarning className="h-4 w-4" />
                        <AlertTitle>Facturas Vencidas</AlertTitle>
                        <AlertDescription className="flex justify-between items-center">
                           <span>Hay {overdueInvoices.length} factura(s) vencida(s) sin pagar.</span>
                            <Button variant="link" size="sm" asChild>
                                <Link href="/dashboard/invoices">Ver Facturas</Link>
                            </Button>
                        </AlertDescription>
                    </Alert>
                )}
                 {lowStockItems.length > 0 && (
                     <Alert variant="destructive">
                        <Warehouse className="h-4 w-4" />
                        <AlertTitle>Stock Bajo</AlertTitle>
                        <AlertDescription className="flex justify-between items-center">
                           <span>{lowStockItems.length} ítem(s) tienen stock bajo.</span>
                             <Button variant="link" size="sm" asChild>
                                <Link href="/dashboard/products">Ver Productos</Link>
                            </Button>
                        </AlertDescription>
                    </Alert>
                )}
            </CardContent>
        </Card>
    );
}

