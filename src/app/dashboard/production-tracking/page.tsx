
"use client";

import { Factory } from "lucide-react";
import { ProductionPipeline } from "./production-pipeline";
import { Button } from "@/components/ui/button";

export default function ProductionTrackingPage() {
  return (
    <div className="flex-1 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">
          Seguimiento de Producción
        </h1>
        <Button>
            <Factory className="mr-2 h-4 w-4" />
            Nuevo Lote de Producción
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Visualiza el estado de cada lote de producción en tiempo real, desde la materia prima hasta el producto terminado.
      </p>
      <ProductionPipeline />
    </div>
  );
}
