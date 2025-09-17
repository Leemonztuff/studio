
"use client";

import { useCallback } from "react";
import {
  Timestamp,
  doc,
  getDoc,
  query,
  where,
  getDocs,
  limit,
  collection,
  serverTimestamp,
  orderBy,
} from "firebase/firestore";
import { useCollection } from "./use-collection";
import { useToast } from "./use-toast";
import { db } from "@/lib/firebase";
import { useCompany } from "./use-company";

// Interface for Client data coming from Firestore
export interface Client {
  id: string;
  clientNumber: string;
  name: string;
  taxId?: string;
  taxCondition?: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
  createdAt: Timestamp;
  covenantId?: string;
  balance: number; // Positive is credit, Negative is debt
  totalSpent?: number; // For recent-sales component
}

// Interface for new client data
export type ClientInput = {
  name: string;
  email?: string;
  taxId?: string;
  taxCondition?: string;
  phone?: string;
  address?: string;
  notes?: string;
  covenantId?: string;
};
export type ClientUpdateInput = Partial<ClientInput>;

export function useClients() {
  const { activeCompany } = useCompany();
  const {
    data: clients,
    loading,
    error,
    addItem,
    updateItem: updateClient,
    deleteItem: deleteClient,
  } = useCollection<Client>("clients");
  const { toast } = useToast();

  const getClientsCollection = useCallback(() => {
    if (!activeCompany) {
      throw new Error("No company ID available");
    }
    return collection(db, `companies/${activeCompany.id}/clients`);
  }, [activeCompany]);

  const generateClientNumber = async (): Promise<string> => {
    if (!activeCompany) throw new Error("No company ID available for client number generation");
    const clientsCollectionRef = collection(db, `companies/${activeCompany.id}/clients`);
    const q = query(clientsCollectionRef, orderBy("clientNumber", "desc"), limit(1));
    
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
        return "C-00001";
    }
    
    const lastClient = querySnapshot.docs[0].data();
    const lastNumberStr = lastClient.clientNumber;
    
    if (!lastNumberStr || !lastNumberStr.startsWith("C-")) {
        console.warn("Last client number format is invalid, starting new sequence.");
        return "C-00001";
    }

    try {
        const lastNum = parseInt(lastNumberStr.split("-")[1], 10);
        const newNum = (lastNum + 1).toString().padStart(5, "0");
        return `C-${newNum}`;
    } catch (e) {
        console.error("Could not parse last client number. Starting new sequence.", e);
        return "C-00001";
    }
};


  const addClient = useCallback(
    async (clientData: ClientInput) => {
      try {
        const clientsCollectionRef = getClientsCollection();

        if (clientData.taxId) {
          const q = query(
            clientsCollectionRef,
            where("taxId", "==", clientData.taxId),
            limit(1)
          );
          const existing = await getDocs(q);
          if (!existing.empty) {
            toast({
              title: "Cliente Duplicado",
              description: `Ya existe un cliente con el CUIT ${clientData.taxId}.`,
              variant: "destructive",
            });
            throw new Error("Client with this taxId already exists");
          }
        }
        
        const clientNumber = await generateClientNumber();

        const dataToSave: any = {
          ...clientData,
          clientNumber,
          balance: 0,
        };
        if (!dataToSave.covenantId) {
          dataToSave.covenantId = null;
        }

        await addItem(dataToSave);
      } catch (error: any) {
        console.error("Error adding client: ", error);
        if (error.message !== "Client with this taxId already exists") {
          toast({
            title: "Error al añadir cliente",
            description: "Hubo un problema al crear el cliente.",
            variant: "destructive",
          });
        }
        throw error;
      }
    },
    [getClientsCollection, addItem, toast]
  );

  const getClient = useCallback(
    async (clientId: string): Promise<Client | null> => {
      if (!activeCompany) return null;
      try {
        const clientRef = doc(
          db,
          `companies/${activeCompany.id}/clients`,
          clientId
        );
        const docSnap = await getDoc(clientRef);
        if (docSnap.exists()) {
          return { id: docSnap.id, ...docSnap.data() } as Client;
        }
        return null;
      } catch (error) {
        console.error("Error getting client:", error);
        return null;
      }
    },
    [activeCompany]
  );

  return { clients, loading, error, addClient, updateClient, deleteClient, getClient };
}
