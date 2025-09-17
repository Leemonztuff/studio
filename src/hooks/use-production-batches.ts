
"use client";

import { Timestamp, where } from "firebase/firestore";
import { useCollection } from "./use-collection";

export const PRODUCTION_STATUSES = {
  pending: "Pendiente",
  in_process: "En Proceso",
  completed: "Completada",
  cancelled: "Anulada",
};

export type ProductionStatus = keyof typeof PRODUCTION_STATUSES;

export interface ProductionBatch {
  id: string;
  batchNumber: string; // Corresponds to workOrderNumber
  productName: string;
  quantity: number;
  status: ProductionStatus;
  workOrderId?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type ProductionBatchInput = Omit<ProductionBatch, "id" | "createdAt" | "updatedAt">;

export function useProductionBatches() {
  const {
    data: batches,
    loading,
    error,
    addItem: addBatch,
    updateItem: updateBatch,
    deleteItem: deleteBatch,
  } = useCollection<ProductionBatch>("production_batches");

  return { batches, loading, error, addBatch, updateBatch, deleteBatch };
}
