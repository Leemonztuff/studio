
"use client";

import { useProductionBatches, PRODUCTION_STATUSES, ProductionStatus, ProductionBatch } from "@/hooks/use-production-batches";
import { useWorkOrders } from "@/hooks/use-work-orders";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Play, Rocket, CheckCircle, Ban, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

const statusConfig: Record<ProductionStatus, { title: string; icon: React.ElementType }> = {
  pending: { title: "Pendiente", icon: Play },
  in_process: { title: "En Proceso", icon: Rocket },
  completed: { title: "Completada", icon: CheckCircle },
  cancelled: { title: "Anulada", icon: Ban },
};

const ProductionBatchCard = ({ batch }: { batch: ProductionBatch }) => {
    const { updateWorkOrderStatus } = useWorkOrders();

    const handleUpdateStatus = (status: ProductionStatus) => {
        if (batch.workOrderId) {
            updateWorkOrderStatus(batch.workOrderId, status);
        }
    };

    return (
        <Card className="mb-2">
            <CardContent className="p-3">
                <div className="flex justify-between items-start">
                    <p className="font-semibold text-sm pr-2">{batch.productName}</p>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-6 w-6 -mr-2 -mt-1 flex-shrink-0">
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                            {batch.status === 'pending' && (
                                <DropdownMenuItem onClick={() => handleUpdateStatus('in_process')}>
                                    <Rocket className="mr-2 h-4 w-4" />
                                    Iniciar Producción
                                </DropdownMenuItem>
                            )}
                            {batch.status === 'in_process' && (
                                <DropdownMenuItem onClick={() => handleUpdateStatus('completed')}>
                                    <CheckCircle className="mr-2 h-4 w-4" />
                                    Marcar como Completada
                                </DropdownMenuItem>
                            )}
                             {batch.status !== 'completed' && batch.status !== 'cancelled' && (
                                <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => handleUpdateStatus('cancelled')} className="text-destructive">
                                    <Ban className="mr-2 h-4 w-4" />
                                    Anular Orden
                                </DropdownMenuItem>
                                </>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
                <p className="text-xs text-muted-foreground">Lote: {batch.batchNumber}</p>
                <p className="text-sm font-bold mt-1">{batch.quantity} unidades</p>
            </CardContent>
        </Card>
    );
};

export function ProductionPipeline() {
  const { batches, loading } = useProductionBatches();

  const groupedBatches = batches.reduce((acc, batch) => {
    const status = batch.status || 'pending';
    (acc[status] = acc[status] || []).push(batch);
    return acc;
  }, {} as Record<ProductionStatus, ProductionBatch[]>);

  if (loading) {
      return (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {Object.keys(statusConfig).map(status => (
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
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-start">
      {(Object.keys(statusConfig) as ProductionStatus[]).map(status => {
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
