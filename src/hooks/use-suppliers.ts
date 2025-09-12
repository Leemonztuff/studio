"use client";

import { useState, useEffect, useCallback } from "react";
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  doc,
  serverTimestamp,
  updateDoc,
  deleteDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";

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
  const { activeCompany } = useCompany();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    // Simulate fetching data for UI development
    setLoading(true);
    setTimeout(() => {
        const demoSuppliers: Supplier[] = [
            { id: '1', name: 'Distribuidora Central', email: 'contacto@districentral.com', phone: '11-2233-4455', createdAt: Timestamp.now() },
            { id: '2', name: 'Insumos Patagónicos SRL', email: 'ventas@ipatagonicos.com', phone: '299-5566-7788', createdAt: Timestamp.now() },
        ];
        setSuppliers(demoSuppliers);
        setLoading(false);
    }, 1000);

  }, [activeCompany]);

  const addSupplier = useCallback(async (supplierData: SupplierInput) => {
    // Logic to be implemented in the next step
    console.log("Adding supplier", supplierData);
    toast({ title: "Funcionalidad no implementada" });
  }, []);

  const updateSupplier = useCallback(async (supplierId: string, supplierData: SupplierUpdateInput) => {
     // Logic to be implemented in the next step
    console.log("Updating supplier", supplierId, supplierData);
    toast({ title: "Funcionalidad no implementada" });
  }, []);

  const deleteSupplier = useCallback(async (supplierId: string) => {
     // Logic to be implemented in the next step
    console.log("Deleting supplier", supplierId);
    toast({ title: "Funcionalidad no implementada" });
  }, []);

  return { suppliers, loading, addSupplier, updateSupplier, deleteSupplier };
}