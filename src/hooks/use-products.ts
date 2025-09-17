
"use client";

import { useCallback } from "react";
import { Timestamp, serverTimestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";

export interface ProductCompositionItem {
  productId: string;
  quantity: number;
}

// Interface for Product data coming from Firestore
export interface Product {
  id: string;
  name: string;
  description?: string;
  type: "product" | "service";
  price: number;
  cost?: number;
  stock?: Record<string, number>; // Maps warehouseId to quantity
  stockTracking: boolean;
  imageUrl?: string;
  status: "active" | "archived";
  productClass: "final_product" | "raw_material" | "hybrid";
  composition: ProductCompositionItem[];
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

// Interface for new product data (without id and timestamps)
export type ProductInput = Omit<Product, "id" | "createdAt" | "updatedAt">;
export type ProductUpdateInput = Partial<ProductInput>;

export function useProducts() {
  const {
    data: products,
    loading,
    error,
    addItem,
    updateItem,
    deleteItem: deleteProduct,
  } = useCollection<Product>("products");
  const { toast } = useToast();

  const addProduct = useCallback(
    async (productData: ProductInput) => {
      const dataToSave: any = { ...productData };
      // Firestore doesn't accept `undefined`. Convert to `null` or remove the key.
      if (dataToSave.cost === undefined || isNaN(dataToSave.cost)) dataToSave.cost = null;
      if (!dataToSave.stockTracking) {
        dataToSave.stock = {}; // Clear stock if not tracking
      }
      
      await addItem({
        ...dataToSave,
        updatedAt: serverTimestamp(),
      });
    },
    [addItem]
  );

  const updateProduct = useCallback(
    async (productId: string, productData: ProductUpdateInput) => {
      const dataToUpdate: any = { ...productData };
      if (dataToUpdate.cost === undefined || isNaN(dataToUpdate.cost)) {
        dataToUpdate.cost = null; // Use null to remove the field in Firestore
      }
      if (!dataToUpdate.stockTracking) {
        dataToUpdate.stock = {};
      }
      
      await updateItem(productId, {
        ...dataToUpdate,
        updatedAt: serverTimestamp(),
      });
    },
    [updateItem]
  );

  return { products, loading, error, addProduct, updateProduct, deleteProduct };
}
