
"use client";

import { useState, useEffect, useCallback } from "react";
import {
  collection,
  onSnapshot,
  query,
  doc,
  updateDoc,
  Timestamp,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";


// Main status types for a shipment
export type ShipmentStatus = "pending" | "in_transit" | "delivered" | "cancelled";

// Interface for Shipment data, designed to be created from a Sale
export interface Shipment {
  id: string;
  saleId: string; // To link back to the original sale
  saleNumber: string; // Denormalized for quick display
  clientId: string;
  clientName: string; // Denormalized
  shippingAddress: string;
  transportCompany: string;
  trackingNumber?: string;
  status: ShipmentStatus;
  dispatchDate: Timestamp;
  estimatedDeliveryDate?: Timestamp;
  notes?: string;
  createdAt: Timestamp;
}

export type ShipmentUpdateInput = {
    status: ShipmentStatus;
    trackingNumber?: string;
}


export function useShipments() {
  const { activeCompany } = useCompany();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

   const getShipmentsCollection = useCallback(() => {
    if (!activeCompany) {
      toast({
        title: "Error",
        description: "No se ha podido identificar la empresa.",
        variant: "destructive",
      });
      throw new Error("No company ID available");
    }
    return collection(db, `companies/${activeCompany.id}/shipments`);
  }, [activeCompany, toast]);

  useEffect(() => {
    if (!activeCompany) {
      setShipments([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const shipmentsCollectionRef = getShipmentsCollection();
    const q = query(shipmentsCollectionRef, orderBy("dispatchDate", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const shipmentsData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        } as Shipment));
        setShipments(shipmentsData);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching shipments:", error);
        toast({
          title: "Error al cargar envíos",
          description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
          variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCompany, toast, getShipmentsCollection]);


  const updateShipment = useCallback(
    async (shipmentId: string, data: Partial<ShipmentUpdateInput>) => {
      try {
        const shipmentsCollectionRef = getShipmentsCollection();
        const shipmentRef = doc(shipmentsCollectionRef, shipmentId);
        await updateDoc(shipmentRef, data);
        toast({
          title: "¡Éxito!",
          description: "El estado del envío se ha actualizado.",
        });
      } catch (error) {
        console.error("Error updating shipment: ", error);
        toast({
          title: "Error al actualizar",
          description: "Hubo un problema al modificar el envío.",
          variant: "destructive",
        });
      }
    },
    [getShipmentsCollection, toast]
  );


  return { shipments, loading, updateShipment };
}

