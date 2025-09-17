
'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DeliveryNotesPage from "../delivery-notes/page";
import CarriersPage from "../carriers/page";
import WarehousesPage from "./warehouses/page";
import { usePathname } from "next/navigation";

export default function LogisticsPage() {
  const pathname = usePathname();
  const isWarehouseDetailPage = pathname.includes('/dashboard/logistics/warehouses/');

  // If we are on a detail page, we don't render the tabs.
  // The layout will be handled by the detail page itself.
  // This is a simple way to avoid layout shifts and complex tab state management.
  if (isWarehouseDetailPage) {
    return null; 
  }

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
