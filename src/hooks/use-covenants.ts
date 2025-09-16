
"use client";

import { Timestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";

export interface Promotion {
  type: 'buy_x_get_y';
  buyQuantity: number;
  getQuantity: number;
}

export interface Covenant {
  id: string;
  name: string;
  description?: string;
  pricelistId?: string;
  createdAt: Timestamp;

  // Billing
  defaultDocumentType: 'order' | 'proforma';
  applyTax: boolean;
  taxRate: number; // e.g., 0.21 for 21%

  // Promotions
  discountPercentage?: number;
  promotions?: Promotion[]; // Array for multiple promotions like N+M
  hasFreeShipping: boolean;
  freeShippingThreshold?: number;

  // AI
  aiSplitPrompt?: string;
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
