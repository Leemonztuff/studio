
"use client";

import { useProductionBatches, PRODUCTION_STATUSES, ProductionStatus, ProductionBatch } from "@/hooks/use-production-batches";
import { useWorkOrders } from "@/hooks/use-work-orders";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";


const statusConfig: Record<ProductionStatus, { title: string; icon: React.ElementType, colorClass: string }> = {
  pending: { title: "Pendiente", icon: Play, colorClass: "text-yellow-600" },
  in_process: { title: "En Proceso", icon: Rocket, colorClass: "text-primary" },
  completed: { title: "Completada", icon: CheckCircle, colorClass: "text-emerald-600" },
  cancelled: { title: "Anulada", icon: Ban, colorClass: "text-destructive" },
};

const ProductionBatchCard = ({ batch }: { batch: ProductionBatch }) => {
    const { updateWorkOrderStatus } = useWorkOrders();

    const handleUpdateStatus = (status: ProductionStatus) => {
        if (batch.workOrderId) {
            updateWorkOrderStatus(batch.workOrderId, status);
        }
    };
    
    const renderAction = () => {
        if (batch.status === 'pending') {
            return (
                <Button size="sm" onClick={() => handleUpdateStatus('in_process')}>
                    <Play className="mr-2 h-4 w-4" /> Iniciar
                </Button>
            )
        }
        if (batch.status === 'in_process') {
            return (
                 <Button size="sm" onClick={() => handleUpdateStatus('completed')}>
                    <CheckCircle className="mr-2 h-4 w-4" /> Completar
                </Button>
            )
        }
        return null;
    }

    return (
        <Card className="mb-3">
            <CardContent className="p-3">
                <div className="flex justify-between items-start">
                    <p className="font-semibold text-sm pr-2">{batch.productName}</p>
                     <p className="text-sm font-bold mt-1 shrink-0">{batch.quantity} unid.</p>
                </div>
                <p className="text-xs text-muted-foreground">Lote: {batch.batchNumber}</p>
            </CardContent>
            {(batch.status === 'pending' || batch.status === 'in_process') && (
                <CardFooter className="p-3 border-t flex justify-between items-center">
                    {renderAction()}
                     <DropdownMenu>
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                     <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-8 w-8">
                                            <MoreHorizontal className="h-4 w-4" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>Más opciones</p>
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleUpdateStatus('cancelled')} className="text-destructive">
                                <Ban className="mr-2 h-4 w-4" />
                                Anular Orden
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </CardFooter>
            )}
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
        const statusBatches = groupedBatches[status] || [];
        return (
          <div key={status} className="p-2 rounded-lg bg-muted/50">
            <h3 className={`font-semibold text-md mb-3 flex items-center gap-2 px-2 ${config.colorClass}`}>
                <Icon className="h-5 w-5" />
                {config.title}
                <span className="ml-auto text-sm font-normal text-muted-foreground">{statusBatches.length}</span>
            </h3>
            <div className="min-h-48 space-y-2 p-1">
              {statusBatches.length > 0 ? (
                statusBatches.map(batch => (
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
