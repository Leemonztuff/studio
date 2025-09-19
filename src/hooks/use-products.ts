
"use client";

import { useCallback } from "react";
import { Timestamp, serverTimestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";

export interface ProductCompositionItem {
  supplyId: string;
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
  stock?: Record<string, {
    physical: number;
    committed: number;
  }>; // Maps warehouseId to quantity object
  stockTracking: boolean;
  imageUrl?: string;
  status: "active" | "archived";
  composition: ProductCompositionItem[];
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

// Interface for new product data (without id and timestamps)
export type ProductInput = Omit<Product, "id" | "createdAt" | "updatedAt">;
export type ProductFormValues = ProductInput;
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
      } else {
        // Initialize stock with physical and committed
        const initialStock: Record<string, { physical: number; committed: number }> = {};
        if (dataToSave.stock) {
          for (const whId in dataToSave.stock) {
            initialStock[whId] = { physical: Number((dataToSave.stock[whId] as any)?.physical || dataToSave.stock[whId]) || 0, committed: 0 };
          }
        }
        dataToSave.stock = initialStock;
      }
      
      await addItem({
        ...dataToSave,
        updatedAt: serverTimestamp(),
      });
      return true;
    },
    [addItem]
  );

  const updateProduct = useCallback(
    async (productId: string, productData: ProductUpdateInput) => {
      const dataToUpdate: any = { ...productData };
      if (dataToUpdate.cost === undefined || isNaN(dataToUpdate.cost)) {
        dataToUpdate.cost = null; // Use null to remove the field in Firestore
      }
      if (productData.stockTracking === false) {
        dataToUpdate.stock = {};
      } else if (productData.stock) {
        // Ensure format is correct when updating
        const updatedStock: Record<string, { physical: number; committed: number }> = {};
        const oldProduct = products.find(p => p.id === productId);
        for (const whId in productData.stock) {
           const currentVal = productData.stock[whId];
           if (typeof (currentVal as any)?.physical === 'number') {
             updatedStock[whId] = { physical: (currentVal as any).physical || 0, committed: (currentVal as any).committed || 0 };
           } else {
             // This might happen from old data or form initialization, let's keep committed value if it exists.
             const oldCommitted = oldProduct?.stock?.[whId]?.committed || 0;
             updatedStock[whId] = { physical: Number(currentVal) || 0, committed: oldCommitted };
           }
        }
        dataToUpdate.stock = updatedStock;
      }
      
      await updateItem(productId, {
        ...dataToUpdate,
        updatedAt: serverTimestamp(),
      });
      return true;
    },
    [updateItem, products]
  );

  return { products, loading, error, addProduct, updateProduct, deleteProduct };
}
