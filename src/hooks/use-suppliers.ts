"use client";

import { Timestamp } from "firebase/firestore";
import { useCollection } from "./use-collection";

export interface Supplier {
  id: string;
  name: string;
  taxId?: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
  createdAt: Timestamp;
}

export type SupplierInput = Omit<Supplier, "id" | "createdAt">;
export type SupplierUpdateInput = Partial<SupplierInput>;

export function useSuppliers() {
  const {
    data: suppliers,
    loading,
    addItem: addSupplier,
    updateItem: updateSupplier,
    deleteItem: deleteSupplier,
  } = useCollection<Supplier>("suppliers");

  return { suppliers, loading, addSupplier, updateSupplier, deleteSupplier };
}
