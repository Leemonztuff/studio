
"use client";

import { useCallback } from "react";
import { Timestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";

export interface Pricelist {
  id: string;
  name: string;
  description?: string;
  createdAt: Timestamp;
  prices: Record<string, number>; // Maps productId to a specific price
}

export type PricelistInput = Omit<Pricelist, "id" | "createdAt">;
export type PricelistUpdateInput = Partial<PricelistInput>;

export function usePricelists() {
  const {
    data: pricelists,
    loading,
    error,
    addItem,
    updateItem,
    deleteItem: deletePricelist,
  } = useCollection<Pricelist>("pricelists");
  const { toast } = useToast();

  const addPricelist = useCallback(
    async (pricelistData: PricelistInput) => {
      // Remove empty price entries before saving
      const cleanedPrices: Record<string, number> = {};
      for (const productId in pricelistData.prices) {
        if (pricelistData.prices[productId] !== null && pricelistData.prices[productId] !== undefined && pricelistData.prices[productId] > 0) {
          cleanedPrices[productId] = pricelistData.prices[productId];
        }
      }
      await addItem({ ...pricelistData, prices: cleanedPrices });
    },
    [addItem]
  );
  
  const updatePricelist = useCallback(
    async (pricelistId: string, pricelistData: PricelistUpdateInput) => {
      const cleanedPrices: Record<string, number> = {};
      if (pricelistData.prices) {
        for (const productId in pricelistData.prices) {
            if (pricelistData.prices[productId] !== null && pricelistData.prices[productId] !== undefined && pricelistData.prices[productId] > 0) {
              cleanedPrices[productId] = pricelistData.prices[productId];
            }
        }
      }
      await updateItem(pricelistId, { ...pricelistData, prices: cleanedPrices });
    },
    [updateItem]
  );

  return { pricelists, loading, error, addPricelist, updatePricelist, deletePricelist };
}
