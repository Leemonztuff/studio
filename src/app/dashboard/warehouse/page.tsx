
'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import WarehousesPage from "../logistics/warehouses/page";
import InventoryAdjustmentsPage from "../inventory-adjustments/page";
import ProductionTrackingPage from "../production-tracking/page";

export default function WarehousePage() {

  return (
    <div className="flex-1 space-y-4">
        <div className="flex items-center">
            <h1 className="text-lg font-semibold md:text-2xl font-headline">Gestión de Almacén y Producción</h1>
        </div>
        <Tabs defaultValue="production" className="w-full">
            <TabsList className="grid w-full grid-cols-2 md:grid-cols-3">
                <TabsTrigger value="production">Seguimiento de Producción</TabsTrigger>
                <TabsTrigger value="warehouses">Almacenes</TabsTrigger>
                <TabsTrigger value="adjustments">Ajustes de Inventario</TabsTrigger>
            </TabsList>
            <TabsContent value="production">
                <ProductionTrackingPage />
            </TabsContent>
            <TabsContent value="warehouses">
                <WarehousesPage />
            </TabsContent>
            <TabsContent value="adjustments">
                <InventoryAdjustmentsPage />
            </TabsContent>
        </Tabs>
    </div>
  );
}
