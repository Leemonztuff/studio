
"use client";

import { Timestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";

export interface Warehouse {
  id: string;
  name: string;
  description?: string;
  isDefault?: boolean;
  createdAt: Timestamp;
}

export type WarehouseInput = Omit<Warehouse, "id" | "createdAt">;
export type WarehouseUpdateInput = Partial<WarehouseInput>;

export function useWarehouses() {
  const {
    data: warehouses,
    loading,
    error,
    addItem: addWarehouse,
    updateItem: updateWarehouse,
    deleteItem: deleteWarehouse,
  } = useCollection<Warehouse>("warehouses");

  return { warehouses, loading, error, addWarehouse, updateWarehouse, deleteWarehouse };
}
