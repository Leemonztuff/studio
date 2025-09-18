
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
  addDoc,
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
  status: 'pending_approval' | 'completed' | 'rejected';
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
                
                adjustmentItems.push({
                    ...item,
                    previousQuantity,
                    variance,
                });
            }

            const itemsWithVariance = adjustmentItems.filter(item => item.variance !== 0);

            if (itemsWithVariance.length === 0) {
              toast({ title: "Sin Novedades", description: "El stock contado coincide con el del sistema. No se requiere ajuste."});
              return; // Stop transaction if no changes
            }

            const newAdjustmentRef = doc(getCollection("inventory_adjustments"));
            const newAdjustment: Omit<InventoryAdjustment, 'id' | 'createdAt'> = {
                adjustmentNumber,
                warehouseId: formData.warehouseId,
                warehouseName: warehouseSnap.data().name,
                date: Timestamp.fromDate(formData.date),
                status: 'pending_approval', // New status
                notes: formData.notes,
                items: itemsWithVariance,
            };
            
            transaction.set(newAdjustmentRef, { ...newAdjustment, createdAt: serverTimestamp() });
            
            // Create a notification for the admin
            const notificationSummary = itemsWithVariance.map(i => `${i.itemName}: ${i.previousQuantity} -> ${i.countedQuantity} (${i.variance > 0 ? '+' : ''}${i.variance})`).join(', ');
            const notificationRef = doc(collection(db, `companies/${activeCompany.id}/notifications`));
            transaction.set(notificationRef, {
              title: `Ajuste de Inventario pendiente: ${adjustmentNumber}`,
              body: `Se ha registrado un nuevo conteo en ${newAdjustment.warehouseName} con diferencias. Resumen: ${notificationSummary}`,
              link: `/dashboard/inventory_adjustments/${newAdjustmentRef.id}`, // Link to the adjustment detail/approval
              action: 'approve_inventory_adjustment',
              actionPayload: { adjustmentId: newAdjustmentRef.id },
              read: false,
              createdAt: serverTimestamp(),
            });
        });
        
        toast({
            title: "Conteo Registrado",
            description: `Se ha enviado la solicitud de ajuste ${adjustmentNumber} para su aprobación.`,
        });

      } catch (error: any) {
        console.error("Error creating inventory adjustment:", error);
        toast({
            title: "Error al Registrar Conteo",
            description: error.message || "No se pudo completar la operación.",
            variant: "destructive",
        });
        throw error;
      }
    }, [activeCompany, getCollection, toast]);

    return { adjustments, loading, error, createAdjustment };
}
