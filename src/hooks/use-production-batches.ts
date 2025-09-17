
"use client";

import { Timestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";

export const PRODUCTION_STATUSES = {
  WAREHOUSE_RAW: "Materia Prima en Depósito",
  OUT_TO_PRINTING: "Enviado a Serigrafía",
  WAREHOUSE_PRINTED: "Serigrafiado en Depósito",
  OUT_TO_LAB: "Enviado a Laboratorio",
  WAREHOUSE_FINISHED: "Producto Terminado",
};

export type ProductionStatus = keyof typeof PRODUCTION_STATUSES;

export interface ProductionBatch {
  id: string;
  batchNumber: string;
  productName: string;
  quantity: number;
  status: ProductionStatus;
  currentWorkOrderId?: string;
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
