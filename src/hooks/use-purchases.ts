

"use client";

import { useCallback } from "react";
import {
  Timestamp,
  doc,
  runTransaction,
  collection,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company.tsx";
import { useToast } from "./use-toast";
import { useCollection } from "./use-collection";
import { createPurchase as createPurchaseService, updatePurchase as updatePurchaseService, deletePurchase as deletePurchaseService } from "@/services/purchase-service";


export interface PurchaseItem {
  itemId: string;
  itemType: "product" | "supply";
  itemName: string;
  quantity: number;
  unitCost: number;
}

export interface Purchase {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  warehouseId: string; // Warehouse to receive the stock
  treasuryAccountId: string; // Account the payment comes from
  date: Timestamp;
  status: "pending" | "received" | "cancelled";
  items: PurchaseItem[];
  total: number;
  notes?: string;
  createdAt: Timestamp;
}

export type PurchaseFormValues = {
  supplierId: string;
  warehouseId: string;
  treasuryAccountId: string;
  date: Date;
  items: {
    itemId: string;
    itemType: "product" | "supply";
    quantity: number;
    unitCost: number;
  }[];
  status: Purchase['status'];
  notes?: string;
};

export type PurchaseUpdateInput = Partial<PurchaseFormValues>;

export function usePurchases() {
  const { activeCompany } = useCompany();
  const {
    data: purchases,
    loading,
    error,
  } = useCollection<Purchase>("purchases");
  const { toast } = useToast();

  const addPurchase = useCallback(
    async (purchaseData: PurchaseFormValues) => {
      if (!activeCompany) throw new Error("No active company found");

      try {
        await createPurchaseService(activeCompany.id, purchaseData);
        toast({
          title: "¡Éxito!",
          description: "La compra se ha registrado correctamente.",
        });
        return true;
      } catch (error: any) {
        console.error("Error adding purchase: ", error);
        toast({
          title: "Error al crear la compra",
          description: error.message || "Hubo un problema al guardar los datos.",
          variant: "destructive",
        });
        return false;
      }
    },
    [activeCompany, toast]
  );

  const updatePurchase = useCallback(
    async (purchaseId: string, purchaseData: PurchaseUpdateInput) => {
      if (!activeCompany) throw new Error("No active company found");

      try {
        await updatePurchaseService(activeCompany.id, purchaseId, purchaseData);
        toast({
          title: "¡Éxito!",
          description: "La compra se ha actualizado correctamente.",
        });
        return true;
      } catch (error: any) {
        console.error("Error updating purchase: ", error);
        toast({
          title: "Error al actualizar",
          description: error.message || "Hubo un problema al modificar la compra.",
          variant: "destructive",
        });
        return false;
      }
    },
    [activeCompany, toast]
  );

  const deletePurchase = useCallback(
    async (purchaseId: string) => {
      if (!activeCompany) throw new Error("No active company found");
      try {
        await deletePurchaseService(activeCompany.id, purchaseId);
        toast({
          title: "Elemento Eliminado",
          description: "La compra ha sido eliminada correctamente.",
        });
      } catch (error: any) {
        console.error("Error deleting purchase: ", error);
        toast({
          title: "Error al eliminar",
          description: error.message || "Hubo un problema al eliminar la compra.",
          variant: "destructive",
        });
      }
    },
    [activeCompany, toast]
  );

  return { purchases, loading, error, addPurchase, updatePurchase, deletePurchase };
}
