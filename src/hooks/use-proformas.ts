
"use client";

import { useCallback } from "react";
import {
  Timestamp,
  doc,
  getDoc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useCollection } from "./use-collection";

interface ProformaItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface Proforma {
  id: string;
  proformaNumber: string;
  clientId: string;
  clientName: string;
  date: Timestamp;
  status: "pending" | "completed" | "cancelled";
  items: ProformaItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  notes?: string;
  validUntil?: Timestamp;
}

export const generateProformaNumber = async (companyId: string): Promise<string> => {
    const proformasCollectionRef = collection(db, `companies/${companyId}/proforma_invoices`);
    const q = query(proformasCollectionRef, orderBy("proformaNumber", "desc"), limit(1));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return "PF-00001";
    }
    const lastNumberStr = querySnapshot.docs[0].data().proformaNumber;
    if (!lastNumberStr || !lastNumberStr.includes('-')) return "PF-00001";
    
    const lastNum = parseInt(lastNumberStr.split("-")[1], 10);
    if (isNaN(lastNum)) {
        return "PF-00001";
    }
    const newNum = (lastNum + 1).toString().padStart(5, "0");
    return `PF-${newNum}`;
};

export function useProformas() {
  const { activeCompany } = useCompany();
  const {
    data: proformas,
    loading,
    error,
    deleteItem: deleteProforma,
  } = useCollection<Proforma>("proforma_invoices");

  const getProforma = useCallback(
    async (proformaId: string): Promise<Proforma | null> => {
      if (!activeCompany) return null;
      try {
        const proformaRef = doc(
          db,
          `companies/${activeCompany.id}/proforma_invoices`,
          proformaId
        );
        const docSnap = await getDoc(proformaRef);
        if (docSnap.exists()) {
          return { id: docSnap.id, ...docSnap.data() } as Proforma;
        }
        return null;
      } catch (error) {
        console.error("Error getting proforma:", error);
        return null;
      }
    },
    [activeCompany]
  );

  return { proformas, loading, error, deleteProforma, getProforma };
}
