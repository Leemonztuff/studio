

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
  DocumentData,
  WithFieldValue,
  UpdateData,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";

export interface DocumentWithId extends DocumentData {
  id: string;
  createdAt: Timestamp;
}

export function useCollection<T extends DocumentWithId>(
  collectionName: string,
  orderByField: string = "createdAt",
  orderDirection: "asc" | "desc" = "desc",
  limitCount?: number
) {
  const { activeCompany, loading: companyLoading } = useCompany(); // <-- Obtener el estado de carga
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const getCollection = useCallback(() => {
    if (!activeCompany) {
      throw new Error("No company ID available");
    }
    return collection(db, `companies/${activeCompany.id}/${collectionName}`);
  }, [activeCompany, collectionName]);

  useEffect(() => {
    // No hacer nada si el contexto de la empresa aún está cargando o no es válido.
    if (companyLoading || !activeCompany) {
      setData([]);
      setLoading(false); // No estamos "cargando" esta colección si no hay empresa.
      return;
    }

    setLoading(true);
    const collectionRef = collection(
      db,
      `companies/${activeCompany.id}/${collectionName}`
    );
    
    let q = query(collectionRef, orderBy(orderByField, orderDirection));
    if (limitCount) {
        q = query(q, limit(limitCount));
    }

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const data = querySnapshot.docs.map(
          (doc) =>
            ({
              id: doc.id,
              ...doc.data(),
            } as T)
        );
        setData(data);
        setLoading(false);
      },
      (error) => {
        console.error(`Error fetching ${collectionName}:`, error);
        toast({
          title: `Error al cargar ${collectionName}`,
          description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
          variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCompany, companyLoading, collectionName, toast, orderByField, orderDirection, limitCount]);

  const addItem = useCallback(
    async (itemData: WithFieldValue<Omit<T, "id" | "createdAt">>) => {
      try {
        const collectionRef = getCollection();
        await addDoc(collectionRef, {
          ...itemData,
          createdAt: serverTimestamp(),
        });
        toast({
          title: "¡Éxito!",
          description: "El elemento se ha añadido correctamente.",
        });
      } catch (error) {
        console.error(`Error adding item to ${collectionName}: `, error);
        toast({
          title: `Error al añadir elemento a ${collectionName}`,
          description: "Hubo un problema al crear el elemento.",
          variant: "destructive",
        });
      }
    },
    [getCollection, collectionName, toast]
  );

  const updateItem = useCallback(
    async (itemId: string, itemData: UpdateData<Omit<T, "id">>) => {
      try {
        const collectionRef = getCollection();
        const itemRef = doc(collectionRef, itemId);
        await updateDoc(itemRef, {
          ...itemData,
          updatedAt: serverTimestamp(),
        });
        toast({
          title: "¡Éxito!",
          description: "El elemento se ha actualizado correctamente.",
        });
      } catch (error) {
        console.error(`Error updating item in ${collectionName}: `, error);
        toast({
          title: "Error al actualizar",
          description: "Hubo un problema al modificar el elemento.",
          variant: "destructive",
        });
      }
    },
    [getCollection, collectionName, toast]
  );

  const deleteItem = useCallback(
    async (itemId: string) => {
      try {
        const collectionRef = getCollection();
        const itemRef = doc(collectionRef, itemId);
        await deleteDoc(itemRef);
        toast({
          title: "Elemento Eliminado",
          description: "El elemento ha sido eliminado correctamente.",
        });
      } catch (error) {
        console.error(`Error deleting item from ${collectionName}: `, error);
        toast({
          title: "Error al eliminar",
          description: "Hubo un problema al eliminar el elemento.",
          variant: "destructive",
        });
      }
    },
    [getCollection, collectionName, toast]
  );

  return { data, loading, addItem, updateItem, deleteItem };
}
