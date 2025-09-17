
"use client";

import { useProductionBatches, PRODUCTION_STATUSES, ProductionStatus, ProductionBatch } from "@/hooks/use-production-batches";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, Truck, Droplet, CheckCircle } from "lucide-react";

const statusConfig: Record<ProductionStatus, { title: string; icon: React.ElementType }> = {
  WAREHOUSE_RAW: { title: "Materia Prima", icon: Package },
  OUT_TO_PRINTING: { title: "En Serigrafía", icon: Truck },
  WAREHOUSE_PRINTED: { title: "Serigrafiado", icon: Package },
  OUT_TO_LAB: { title: "En Laboratorio", icon: Droplet },
  WAREHOUSE_FINISHED: { title: "Terminado", icon: CheckCircle },
};

const ProductionBatchCard = ({ batch }: { batch: ProductionBatch }) => (
    <Card className="mb-2">
        <CardContent className="p-3">
            <p className="font-semibold text-sm">{batch.productName}</p>
            <p className="text-xs text-muted-foreground">Lote: {batch.batchNumber}</p>
            <p className="text-sm font-bold mt-1">{batch.quantity} unidades</p>
        </CardContent>
    </Card>
)

export function ProductionPipeline() {
  const { batches, loading } = useProductionBatches();

  const groupedBatches = batches.reduce((acc, batch) => {
    (acc[batch.status] = acc[batch.status] || []).push(batch);
    return acc;
  }, {} as Record<ProductionStatus, ProductionBatch[]>);

  if (loading) {
      return (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {Object.keys(PRODUCTION_STATUSES).map(status => (
                  <div key={status} className="p-2 rounded-lg bg-muted/50">
                      <Skeleton className="h-6 w-3/4 mb-4" />
                      <Skeleton className="h-20 w-full mb-2" />
                      <Skeleton className="h-20 w-full" />
                  </div>
              ))}
          </div>
      )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-start">
      {(Object.keys(PRODUCTION_STATUSES) as ProductionStatus[]).map(status => {
        const config = statusConfig[status];
        const Icon = config.icon;
        return (
          <div key={status} className="p-2 rounded-lg bg-muted/50">
            <h3 className="font-semibold text-md mb-3 flex items-center gap-2">
                <Icon className="h-5 w-5 text-primary" />
                {config.title}
            </h3>
            <div className="min-h-48">
              {groupedBatches[status]?.length > 0 ? (
                groupedBatches[status].map(batch => (
                  <ProductionBatchCard key={batch.id} batch={batch} />
                ))
              ) : (
                <div className="text-center text-xs text-muted-foreground pt-10">
                    No hay lotes en esta etapa.
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
