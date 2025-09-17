
"use client";

import { useCallback } from "react";
import {
  Timestamp,
  doc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company.tsx";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";
import { createWorkOrder, changeWorkOrderStatus } from "@/services/work-order-service";

interface WorkOrderItem {
  itemId: string;
  itemType: "product" | "supply";
  itemName: string;
  quantity: number;
}

export interface WorkOrder {
  id: string;
  workOrderNumber: string;
  description: string;
  status: "pending" | "in_process" | "completed" | "cancelled";
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  date: Timestamp;
  completedDate?: Timestamp;
  sourceMaterials: WorkOrderItem[];
  resultingProduct: WorkOrderItem;
  notes?: string;
  createdAt: Timestamp;
}

export type WorkOrderFormValues = {
  description: string;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  date: Date;
  sourceMaterials: {
    itemId: string;
    itemType: "product" | "supply";
    quantity: number;
  }[];
  resultingProduct: {
    itemId: string;
    itemType: "product" | "supply";
    quantity: number;
  };
  notes?: string;
};


export function useWorkOrders() {
  const { activeCompany } = useCompany();
  const { toast } = useToast();
  const {
    data: workOrders,
    loading,
    error,
    deleteItem,
  } = useCollection<WorkOrder>("work_orders");

  const addWorkOrder = useCallback(
    async (formData: WorkOrderFormValues) => {
      if (!activeCompany) throw new Error("No active company found");
      try {
        await createWorkOrder(activeCompany.id, formData);
        toast({
            title: "Orden de Trabajo Creada",
            description: "La nueva orden de trabajo y su lote de producción han sido registrados.",
        });

      } catch (error: any) {
         console.error("Error adding work order: ", error);
         toast({
            title: "Error al crear OT",
            description: error.message || "No se pudo registrar la orden de trabajo.",
            variant: "destructive",
         });
         throw error;
      }
    }, [activeCompany, toast]);

    const updateWorkOrderStatus = useCallback(async (workOrderId: string, newStatus: WorkOrder['status']) => {
        if (!activeCompany) throw new Error("No active company found");
        try {
            await changeWorkOrderStatus(activeCompany.id, workOrderId, newStatus);
            toast({
                title: "Estado Actualizado",
                description: `La orden de trabajo ahora está: ${newStatus}.`,
            });
        } catch (error: any) {
            console.error("Error updating work order status:", error);
            toast({
                title: "Error al actualizar estado",
                description: error.message || "No se pudo cambiar el estado de la OT.",
                variant: "destructive",
            });
            throw error;
        }

    }, [activeCompany, toast]);


  return { workOrders, loading, error, addWorkOrder, updateWorkOrderStatus, deleteItem };
}
