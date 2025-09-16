
'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DeliveryNotesPage from "../delivery-notes/page";
import CarriersPage from "../carriers/page";

export default function LogisticsPage() {
  return (
    <div className="flex-1 space-y-4">
        <div className="flex items-center">
            <h1 className="text-lg font-semibold md:text-2xl font-headline">Logística y Envíos</h1>
        </div>
        <Tabs defaultValue="delivery-notes" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="delivery-notes">Remitos</TabsTrigger>
                <TabsTrigger value="carriers">Transportistas</TabsTrigger>
            </TabsList>
            <TabsContent value="delivery-notes">
                <DeliveryNotesPage />
            </TabsContent>
            <TabsContent value="carriers">
                <CarriersPage />
            </TabsContent>
        </Tabs>
    </div>
  );
}
