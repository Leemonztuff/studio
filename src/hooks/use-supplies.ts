
"use client";

import { useCallback } from "react";
import { Timestamp, serverTimestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";

// Interface for Supply data coming from Firestore
export interface Supply {
  id: string;
  name: string;
  description?: string;
  cost?: number;
  stock?: Record<string, number>; // Maps warehouseId to quantity
  stockTracking: boolean;
  imageUrl?: string;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

// Interface for new supply data
export type SupplyInput = Omit<Supply, "id" | "createdAt" | "updatedAt">;
export type SupplyFormValues = SupplyInput;
export type SupplyUpdateInput = Partial<SupplyInput>;

export function useSupplies() {
  const {
    data: supplies,
    loading,
    error,
    addItem,
    updateItem,
    deleteItem: deleteSupply,
  } = useCollection<Supply>("supplies");

  const addSupply = useCallback(
    async (supplyData: SupplyInput) => {
      const dataToSave: any = { ...supplyData };
      if (dataToSave.cost === undefined || isNaN(dataToSave.cost)) dataToSave.cost = null;
      if (!dataToSave.stockTracking) {
        dataToSave.stock = {};
      }
      await addItem({
        ...dataToSave,
        updatedAt: serverTimestamp(),
      });
    },
    [addItem]
  );

  const updateSupply = useCallback(
    async (supplyId: string, supplyData: SupplyUpdateInput) => {
      const dataToUpdate: any = { ...supplyData };
      if (dataToUpdate.cost === undefined || isNaN(dataToUpdate.cost)) {
        dataToUpdate.cost = null;
      }
      if (!dataToUpdate.stockTracking) {
        dataToUpdate.stock = {};
      }
      await updateItem(supplyId, {
        ...dataToUpdate,
        updatedAt: serverTimestamp(),
      });
    },
    [updateItem]
  );

  return { supplies, loading, error, addSupply, updateSupply, deleteSupply };
}
