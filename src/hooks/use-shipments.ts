
"use client";

import { useState, useEffect } from "react";
import { Timestamp } from "firebase/firestore";
import { useCompany } from "@/hooks/use-company";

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

// Dummy data for demonstration purposes
const demoShipments: Shipment[] = [
  {
    id: "ship-001",
    saleId: "sale-abc",
    saleNumber: "V-00128",
    clientId: "client-1",
    clientName: "Olivia Martin",
    shippingAddress: "Calle Falsa 123, 28080 Madrid",
    transportCompany: "Correcaminos Express",
    trackingNumber: "TRK123456789",
    status: "in_transit",
    dispatchDate: Timestamp.fromDate(new Date("2025-09-10")),
    createdAt: Timestamp.fromDate(new Date("2025-09-10")),
  },
  {
    id: "ship-002",
    saleId: "sale-def",
    saleNumber: "V-00127",
    clientId: "client-2",
    clientName: "Jackson Lee",
    shippingAddress: "Av. Corrientes 2037, CABA",
    transportCompany: "Transportes El Rápido",
    trackingNumber: "TER987654321",
    status: "delivered",
    dispatchDate: Timestamp.fromDate(new Date("2025-09-08")),
    createdAt: Timestamp.fromDate(new Date("2025-09-08")),
  },
  {
    id: "ship-003",
    saleId: "sale-ghi",
    saleNumber: "V-00125",
    clientId: "client-3",
    clientName: "Isabella Nguyen",
    shippingAddress: "Plaza Catalunya 1, 08002 Barcelona",
    transportCompany: "Logística Veloz",
    status: "pending",
    dispatchDate: Timestamp.fromDate(new Date("2025-09-11")),
    createdAt: Timestamp.fromDate(new Date("2025-09-11")),
  },
];


export function useShipments() {
  const { activeCompany } = useCompany();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  
  // For now, this hook just returns static demo data.
  // We will connect it to Firestore in the next step.
  useEffect(() => {
    setLoading(true);
    if (activeCompany) {
      // Simulate a network request
      setTimeout(() => {
        setShipments(demoShipments);
        setLoading(false);
      }, 500);
    } else {
      setShipments([]);
      setLoading(false);
    }
  }, [activeCompany]);

  return { shipments, loading };
}

