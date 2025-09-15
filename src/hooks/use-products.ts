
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

// Interface for Product data coming from Firestore
export interface Product {
  id: string;
  name: string;
  description?: string;
  type: "product" | "service";
  price: number;
  cost?: number;
  stock?: number;
  stockTracking: boolean;
  imageUrl?: string;
  status: "active" | "archived";
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

// Interface for new product data (without id and timestamps)
export type ProductInput = Omit<Product, "id" | "createdAt" | "updatedAt">;
export type ProductUpdateInput = Partial<ProductInput>;


export function useProducts() {
  const { activeCompany } = useCompany();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (!activeCompany) {
        setProducts([]);
        setLoading(false);
        return;
    };

    setLoading(true);
    setError(null);
    const productsCollectionRef = collection(db, `companies/${activeCompany.id}/products`);
    const q = query(productsCollectionRef);

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const productsData = querySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as Product));
        setProducts(productsData);
        setLoading(false);
      },
      (err) => {
        console.error("Error fetching products:", err);
        setError(err);
        toast({
            title: "Error al cargar productos",
            description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
            variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCompany, toast]);

  const getProductsCollection = useCallback(() => {
      if (!activeCompany) {
        toast({
          title: "Error",
          description: "No se ha podido identificar la empresa.",
          variant: "destructive",
        });
        throw new Error("No active company found");
      }
      return collection(db, `companies/${activeCompany.id}/products`);
  }, [activeCompany, toast]);

  const addProduct = useCallback(
    async (productData: ProductInput) => {
      try {
        const productsCollectionRef = getProductsCollection();
        
        const dataToSave: any = { ...productData };
        // Firestore doesn't accept `undefined`. Convert to `null` or remove the key.
        if (dataToSave.cost === undefined || isNaN(dataToSave.cost)) delete dataToSave.cost;
        if (dataToSave.stock === undefined || isNaN(dataToSave.stock)) delete dataToSave.stock;
        
        await addDoc(productsCollectionRef, {
          ...dataToSave,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        toast({
          title: "¡Éxito!",
          description: "El producto se ha añadido correctamente.",
        });
      } catch (error) {
        console.error("Error adding product: ", error);
        toast({
            title: "Error al añadir producto",
            description: "Hubo un problema al crear el producto.",
            variant: "destructive",
        });
      }
    },
    [getProductsCollection, toast]
  );

  const updateProduct = useCallback(
    async (productId: string, productData: ProductUpdateInput) => {
       try {
        const productsCollectionRef = getProductsCollection();
        const productRef = doc(productsCollectionRef, productId);
        
        const dataToUpdate: any = { ...productData };
        if (dataToUpdate.cost === undefined || isNaN(dataToUpdate.cost)) {
            dataToUpdate.cost = null; // Use null to remove the field in Firestore
        }
        if (dataToUpdate.stock === undefined || isNaN(dataToUpdate.stock)) {
            dataToUpdate.stock = null;
        }
        
        await updateDoc(productRef, {
            ...dataToUpdate,
            updatedAt: serverTimestamp(),
        });
        toast({
          title: "¡Éxito!",
          description: "El producto se ha actualizado correctamente.",
        });
      } catch (error) {
        console.error("Error updating product: ", error);
        toast({
            title: "Error al actualizar",
            description: "Hubo un problema al modificar el producto.",
            variant: "destructive",
        });
      }
    },
    [getProductsCollection, toast]
  );

   const deleteProduct = useCallback(
    async (productId: string) => {
      try {
        const productsCollectionRef = getProductsCollection();
        const productRef = doc(productsCollectionRef, productId);
        await deleteDoc(productRef);
        toast({
          title: "Producto Eliminado",
          description: "El producto ha sido eliminado correctamente.",
        });
      } catch (error) {
        console.error("Error deleting product: ", error);
        toast({
            title: "Error al eliminar",
            description: "Hubo un problema al eliminar el producto.",
            variant: "destructive",
        });
      }
    },
    [getProductsCollection, toast]
  );


  return { products, loading, error, addProduct, updateProduct, deleteProduct };
}
