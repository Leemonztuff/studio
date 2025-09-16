
"use client";

import { Timestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";

export interface Carrier {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  trackingUrl?: string;
  notes?: string;
  createdAt: Timestamp;
}

export type CarrierInput = Omit<Carrier, "id" | "createdAt">;
export type CarrierUpdateInput = Partial<CarrierInput>;

export function useCarriers() {
  const {
    data: carriers,
    loading,
    addItem: addCarrier,
    updateItem: updateCarrier,
    deleteItem: deleteCarrier,
  } = useCollection<Carrier>("carriers");

  return { carriers, loading, addCarrier, updateCarrier, deleteCarrier };
}
