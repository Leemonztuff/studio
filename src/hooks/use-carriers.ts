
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
  const { activeCompany } = useCompany();
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    if (!activeCompany) {
      setCarriers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const carriersCollectionRef = collection(db, `companies/${activeCompany.id}/carriers`);
    const q = query(carriersCollectionRef);

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const carriersData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        } as Carrier));
        setCarriers(carriersData);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching carriers:", error);
        toast({
          title: "Error al cargar transportistas",
          description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
          variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCompany, toast]);

  const getCarriersCollection = useCallback(() => {
    if (!activeCompany) {
      toast({
        title: "Error",
        description: "No se ha podido identificar la empresa.",
        variant: "destructive",
      });
      throw new Error("No company ID available");
    }
    return collection(db, `companies/${activeCompany.id}/carriers`);
  }, [activeCompany, toast]);

  const addCarrier = useCallback(
    async (carrierData: CarrierInput) => {
      try {
        const carriersCollectionRef = getCarriersCollection();
        await addDoc(carriersCollectionRef, {
          ...carrierData,
          createdAt: serverTimestamp(),
        });
        toast({
          title: "¡Éxito!",
          description: "El transportista se ha añadido correctamente.",
        });
      } catch (error) {
        console.error("Error adding carrier: ", error);
        toast({
          title: "Error al añadir transportista",
          description: "Hubo un problema al crear el transportista.",
          variant: "destructive",
        });
      }
    },
    [getCarriersCollection, toast]
  );

  const updateCarrier = useCallback(
    async (carrierId: string, carrierData: CarrierUpdateInput) => {
      try {
        const carriersCollectionRef = getCarriersCollection();
        const carrierRef = doc(carriersCollectionRef, carrierId);
        await updateDoc(carrierRef, {
          ...carrierData,
          updatedAt: serverTimestamp(),
        });
        toast({
          title: "¡Éxito!",
          description: "El transportista se ha actualizado correctamente.",
        });
      } catch (error) {
        console.error("Error updating carrier: ", error);
        toast({
          title: "Error al actualizar",
          description: "Hubo un problema al modificar el transportista.",
          variant: "destructive",
        });
      }
    },
    [getCarriersCollection, toast]
  );

  const deleteCarrier = useCallback(
    async (carrierId: string) => {
      try {
        const carriersCollectionRef = getCarriersCollection();
        const carrierRef = doc(carriersCollectionRef, carrierId);
        await deleteDoc(carrierRef);
        toast({
          title: "Transportista Eliminado",
          description: "El transportista ha sido eliminado correctamente.",
        });
      } catch (error) {
        console.error("Error deleting carrier: ", error);
        toast({
          title: "Error al eliminar",
          description: "Hubo un problema al eliminar el transportista.",
          variant: "destructive",
        });
      }
    },
    [getCarriersCollection, toast]
  );

  return { carriers, loading, addCarrier, updateCarrier, deleteCarrier };
}
