
"use client";

import { Factory } from "lucide-react";
import { ProductionPipeline } from "./production-pipeline";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { WorkOrderForm, WorkOrderFormValues } from "../work-orders/work-order-form";
import { useWorkOrders } from "@/hooks/use-work-orders";

export default function ProductionTrackingPage() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { addWorkOrder } = useWorkOrders();

  const handleFormSubmit = async (values: WorkOrderFormValues) => {
    setIsSubmitting(true);
    try {
        await addWorkOrder(values);
        setIsFormOpen(false);
        return true;
    } catch (error) {
        console.error("Failed to add work order from production tracking:", error);
        return false;
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="flex-1 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold md:text-2xl font-headline">
            Seguimiento de Producción
          </h1>
          <Button onClick={() => setIsFormOpen(true)}>
              <Factory className="mr-2 h-4 w-4" />
              Nuevo Lote de Producción
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Visualiza el estado de cada lote de producción en tiempo real, desde la materia prima hasta el producto terminado.
        </p>
        <ProductionPipeline />
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-headline">Crear Nuevo Lote / Orden de Trabajo</DialogTitle>
            <DialogDescription>
                Define los materiales de origen y el producto resultante para iniciar un nuevo lote de producción.
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-y-auto pr-2">
            <WorkOrderForm onSubmit={handleFormSubmit} isSaving={isSubmitting} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
