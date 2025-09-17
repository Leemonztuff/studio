
'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DeliveryNotesPage from "../delivery-notes/page";
import CarriersPage from "../carriers/page";
import WarehousesPage from "./warehouses/page";

export default function LogisticsPage() {
  return (
    <div className="flex-1 space-y-4">
        <div className="flex items-center">
            <h1 className="text-lg font-semibold md:text-2xl font-headline">Logística y Envíos</h1>
        </div>
        <Tabs defaultValue="delivery-notes" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="delivery-notes">Remitos</TabsTrigger>
                <TabsTrigger value="carriers">Transportistas</TabsTrigger>
                <TabsTrigger value="warehouses">Almacenes</TabsTrigger>
            </TabsList>
            <TabsContent value="delivery-notes">
                <DeliveryNotesPage />
            </TabsContent>
            <TabsContent value="carriers">
                <CarriersPage />
            </TabsContent>
            <TabsContent value="warehouses">
                <WarehousesPage />
            </TabsContent>
        </Tabs>
    </div>
  );
}
