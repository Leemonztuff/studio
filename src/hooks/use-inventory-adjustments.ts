
"use client";

import { useCallback } from "react";
import {
  Timestamp,
  doc,
  runTransaction,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company.tsx";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";
import type { Product } from "./use-products";
import type { Supply } from "./use-supplies";

export interface AdjustmentItem {
  itemId: string;
  itemType: "product" | "supply";
  itemName: string;
  countedQuantity: number;
  previousQuantity: number;
  variance: number;
}

export interface InventoryAdjustment {
  id: string;
  adjustmentNumber: string;
  warehouseId: string;
  warehouseName: string;
  date: Timestamp;
  notes?: string;
  items: AdjustmentItem[];
  createdAt: Timestamp;
}

export type InventoryAdjustmentFormValues = {
  warehouseId: string;
  date: Date;
  notes?: string;
  items: {
    itemId: string;
    itemType: "product" | "supply";
    itemName: string;
    countedQuantity: number;
  }[];
};

const generateAdjustmentNumber = async (companyId: string): Promise<string> => {
    const adjustmentsCollectionRef = collection(db, `companies/${companyId}/inventory_adjustments`);
    const q = query(adjustmentsCollectionRef, orderBy("adjustmentNumber", "desc"), limit(1));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return "AJ-00001";
    }
    const lastNumberStr = querySnapshot.docs[0].data().adjustmentNumber;
    if (!lastNumberStr || !lastNumberStr.includes('-')) return "AJ-00001";
    
    const lastNum = parseInt(lastNumberStr.split("-")[1], 10);
    if (isNaN(lastNum)) {
        return "AJ-00001";
    }
    const newNum = (lastNum + 1).toString().padStart(5, "0");
    return `AJ-${newNum}`;
};


export function useInventoryAdjustments() {
  const { activeCompany } = useCompany();
  const { toast } = useToast();
  const {
    data: adjustments,
    loading,
    error,
  } = useCollection<InventoryAdjustment>("inventory_adjustments");

  const getCollection = useCallback((collectionName: string) => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/${collectionName}`);
  }, [activeCompany]);

  const createAdjustment = useCallback(async (formData: InventoryAdjustmentFormValues) => {
      if (!activeCompany) throw new Error("No active company found");

      try {
        const adjustmentNumber = await generateAdjustmentNumber(activeCompany.id);
        
        await runTransaction(db, async (transaction) => {
            const warehouseRef = doc(db, `companies/${activeCompany.id}/warehouses`, formData.warehouseId);
            const warehouseSnap = await transaction.get(warehouseRef);
            if (!warehouseSnap.exists()) throw new Error("Warehouse not found");

            const adjustmentItems: AdjustmentItem[] = [];

            for (const item of formData.items) {
                const itemCollection = item.itemType === 'product' ? 'products' : 'supplies';
                const itemRef = doc(db, `companies/${activeCompany.id}/${itemCollection}`, item.itemId);
                const itemSnap = await transaction.get(itemRef);

                if (!itemSnap.exists()) throw new Error(`Item ${item.itemName} not found.`);
                
                const itemData = itemSnap.data() as Product | Supply;
                const previousQuantity = itemData.stock?.[formData.warehouseId]?.physical || 0;
                const variance = item.countedQuantity - previousQuantity;
                
                if (variance !== 0) {
                     // Update the physical stock for the item
                    transaction.update(itemRef, {
                        [`stock.${formData.warehouseId}.physical`]: item.countedQuantity
                    });
                }
                
                adjustmentItems.push({
                    ...item,
                    previousQuantity,
                    variance,
                });
            }

            const newAdjustmentRef = doc(getCollection("inventory_adjustments"));
            const newAdjustment: Omit<InventoryAdjustment, 'id' | 'createdAt'> = {
                adjustmentNumber,
                warehouseId: formData.warehouseId,
                warehouseName: warehouseSnap.data().name,
                date: Timestamp.fromDate(formData.date),
                notes: formData.notes,
                items: adjustmentItems.filter(item => item.variance !== 0), // Only log items with changes
            };
            
            transaction.set(newAdjustmentRef, { ...newAdjustment, createdAt: serverTimestamp() });
        });
        
        toast({
            title: "Ajuste de Inventario Completo",
            description: `Se ha registrado el ajuste ${adjustmentNumber} y se ha actualizado el stock.`,
        });

      } catch (error: any) {
        console.error("Error creating inventory adjustment:", error);
        toast({
            title: "Error al Ajustar Inventario",
            description: error.message || "No se pudo completar la operación.",
            variant: "destructive",
        });
        throw error;
      }
    }, [activeCompany, getCollection, toast]);

    return { adjustments, loading, error, createAdjustment };
}
