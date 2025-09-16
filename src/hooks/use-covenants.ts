
"use client";

import { Timestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";

export interface Covenant {
  id: string;
  name: string;
  description?: string;
  pricelistId?: string; // For future use
  createdAt: Timestamp;
}

export type CovenantInput = Omit<Covenant, "id" | "createdAt">;
export type CovenantUpdateInput = Partial<CovenantInput>;

export function useCovenants() {
  const {
    data: covenants,
    loading,
    error,
    addItem: addCovenant,
    updateItem: updateCovenant,
    deleteItem: deleteCovenant,
  } = useCollection<Covenant>("covenants");

  return { covenants, loading, error, addCovenant, updateCovenant, deleteCovenant };
}
