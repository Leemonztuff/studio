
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
  getDoc,
  where,
  getDocs,
  limit,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";

// Interface for Client data coming from Firestore
export interface Client {
  id: string;
  name: string;
  taxId?: string;
  taxCondition?: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
  createdAt: Timestamp;
  totalSpent?: number;
  lastPurchaseDate?: Timestamp;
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
};
export type ClientUpdateInput = Partial<ClientInput>;

export function useClients() {
  const { activeCompany } = useCompany();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { toast } = useToast();

  const getClientsCollection = useCallback(() => {
    if (!activeCompany) {
      throw new Error("No company ID available");
    }
    return collection(db, `companies/${activeCompany.id}/clients`);
  }, [activeCompany]);

  useEffect(() => {
    if (!activeCompany) {
      setClients([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const clientsCollectionRef = getClientsCollection();
    const q = query(clientsCollectionRef);

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const clientsData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        } as Client));
        setClients(clientsData);
        setLoading(false);
      },
      (err) => {
        console.error("Error fetching clients:", err);
        setError(err);
        toast({
          title: "Error al cargar clientes",
          description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
          variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCompany, toast, getClientsCollection]);

  const addClient = useCallback(
    async (clientData: ClientInput) => {
      try {
        const clientsCollectionRef = getClientsCollection();
        
        if (clientData.taxId) {
            const q = query(clientsCollectionRef, where("taxId", "==", clientData.taxId), limit(1));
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

        await addDoc(clientsCollectionRef, {
          ...clientData,
          createdAt: serverTimestamp(),
          totalSpent: 0,
        });
        toast({
          title: "¡Éxito!",
          description: "El cliente se ha añadido correctamente.",
        });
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
    [getClientsCollection, toast]
  );

  const updateClient = useCallback(
    async (clientId: string, clientData: ClientUpdateInput) => {
      try {
        const clientsCollectionRef = getClientsCollection();
        const clientRef = doc(clientsCollectionRef, clientId);
        await updateDoc(clientRef, {
          ...clientData,
          updatedAt: serverTimestamp(),
        });
        toast({
          title: "¡Éxito!",
          description: "El cliente se ha actualizado correctamente.",
        });
      } catch (error) {
        console.error("Error updating client: ", error);
        toast({
          title: "Error al actualizar",
          description: "Hubo un problema al modificar el cliente.",
          variant: "destructive",
        });
      }
    },
    [getClientsCollection, toast]
  );

  const deleteClient = useCallback(
    async (clientId: string) => {
      try {
        const clientsCollectionRef = getClientsCollection();
        const clientRef = doc(clientsCollectionRef, clientId);
        await deleteDoc(clientRef);
        toast({
          title: "Cliente Eliminado",
          description: "El cliente ha sido eliminado correctamente.",
        });
      } catch (error) {
        console.error("Error deleting client: ", error);
        toast({
          title: "Error al eliminar",
          description: "Hubo un problema al eliminar el cliente.",
          variant: "destructive",
        });
      }
    },
    [getClientsCollection, toast]
  );
  
  const getClient = useCallback(async (clientId: string): Promise<Client | null> => {
    if (!activeCompany) return null;
    try {
        const clientRef = doc(db, `companies/${activeCompany.id}/clients`, clientId);
        const docSnap = await getDoc(clientRef);
        if (docSnap.exists()) {
            return { id: docSnap.id, ...docSnap.data() } as Client;
        }
        return null;
    } catch (error) {
        console.error("Error getting client:", error);
        return null;
    }
  }, [activeCompany]);

  return { clients, loading, error, addClient, updateClient, deleteClient, getClient };
}
