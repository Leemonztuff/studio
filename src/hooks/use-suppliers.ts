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
    if (!activeCompany) {
      setSuppliers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const suppliersCollectionRef = collection(db, `companies/${activeCompany.id}/suppliers`);
    const q = query(suppliersCollectionRef);

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const suppliersData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        } as Supplier));
        setSuppliers(suppliersData);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching suppliers:", error);
        toast({
          title: "Error al cargar proveedores",
          description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
          variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCompany, toast]);

  const getSuppliersCollection = useCallback(() => {
    if (!activeCompany) {
      toast({
        title: "Error",
        description: "No se ha podido identificar la empresa.",
        variant: "destructive",
      });
      throw new Error("No company ID available");
    }
    return collection(db, `companies/${activeCompany.id}/suppliers`);
  }, [activeCompany, toast]);

  const addSupplier = useCallback(
    async (supplierData: SupplierInput) => {
      try {
        const suppliersCollectionRef = getSuppliersCollection();
        await addDoc(suppliersCollectionRef, {
          ...supplierData,
          createdAt: serverTimestamp(),
        });
        toast({
          title: "¡Éxito!",
          description: "El proveedor se ha añadido correctamente.",
        });
      } catch (error) {
        console.error("Error adding supplier: ", error);
        toast({
          title: "Error al añadir proveedor",
          description: "Hubo un problema al crear el proveedor.",
          variant: "destructive",
        });
      }
    },
    [getSuppliersCollection, toast]
  );

  const updateSupplier = useCallback(
    async (supplierId: string, supplierData: SupplierUpdateInput) => {
      try {
        const suppliersCollectionRef = getSuppliersCollection();
        const supplierRef = doc(suppliersCollectionRef, supplierId);
        await updateDoc(supplierRef, {
          ...supplierData,
          updatedAt: serverTimestamp(),
        });
        toast({
          title: "¡Éxito!",
          description: "El proveedor se ha actualizado correctamente.",
        });
      } catch (error) {
        console.error("Error updating supplier: ", error);
        toast({
          title: "Error al actualizar",
          description: "Hubo un problema al modificar el proveedor.",
          variant: "destructive",
        });
      }
    },
    [getSuppliersCollection, toast]
  );

  const deleteSupplier = useCallback(
    async (supplierId: string) => {
      try {
        const suppliersCollectionRef = getSuppliersCollection();
        const supplierRef = doc(suppliersCollectionRef, supplierId);
        await deleteDoc(supplierRef);
        toast({
          title: "Proveedor Eliminado",
          description: "El proveedor ha sido eliminado correctamente.",
        });
      } catch (error) {
        console.error("Error deleting supplier: ", error);
        toast({
          title: "Error al eliminar",
          description: "Hubo un problema al eliminar el proveedor.",
          variant: "destructive",
        });
      }
    },
    [getSuppliersCollection, toast]
  );

  return { suppliers, loading, addSupplier, updateSupplier, deleteSupplier };
}
