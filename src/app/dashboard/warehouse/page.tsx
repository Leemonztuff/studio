
'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import WarehousesPage from "../logistics/warehouses/page";
import InventoryAdjustmentsPage from "../inventory-adjustments/page";
import WorkOrdersPage from "../work-orders/page";
import ProductionTrackingPage from "../production-tracking/page";

export default function WarehousePage() {

  return (
    <div className="flex-1 space-y-4">
        <div className="flex items-center">
            <h1 className="text-lg font-semibold md:text-2xl font-headline">Gestión de Almacén</h1>
        </div>
        <Tabs defaultValue="warehouses" className="w-full">
            <TabsList className="grid w-full grid-cols-2 md:grid-cols-4">
                <TabsTrigger value="warehouses">Almacenes</TabsTrigger>
                <TabsTrigger value="adjustments">Ajustes de Inventario</TabsTrigger>
                <TabsTrigger value="work-orders">Órdenes de Trabajo</TabsTrigger>
                <TabsTrigger value="production">Seguimiento</TabsTrigger>
            </TabsList>
            <TabsContent value="warehouses">
                <WarehousesPage />
            </TabsContent>
            <TabsContent value="adjustments">
                <InventoryAdjustmentsPage />
            </TabsContent>
             <TabsContent value="work-orders">
                <WorkOrdersPage />
            </TabsContent>
            <TabsContent value="production">
                <ProductionTrackingPage />
            </TabsContent>
        </Tabs>
    </div>
  );
}
