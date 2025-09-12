
"use client";

import { useState, useEffect, useCallback } from "react";
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  deleteDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/hooks/use-auth";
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

// Mock to get user's active company. In a real app, this would be part of a user/session context.
async function getUserCompanyId(userId: string): Promise<string | null> {
    const userDocRef = doc(db, "users", userId);
    try {
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists()) {
            const userData = userDoc.data();
            // Assuming the user document has a `roles` map like: { companyId1: 'admin', companyId2: 'viewer' }
            // For now, we'll just pick the first company found. A real app would have a company switcher UI.
            if (userData.roles && Object.keys(userData.roles).length > 0) {
                return Object.keys(userData.roles)[0];
            }
        }
        // Fallback for demo purposes if the user doc or roles don't exist.
        // In a production app, you'd likely enforce company creation/selection after sign-up.
        console.warn("User has no company assigned in Firestore. Using fallback 'demo-company-123'.");
        return "demo-company-123";
    } catch (error) {
        console.error("Error getting user company ID:", error);
        // Return fallback on error to allow demo to proceed.
        return "demo-company-123";
    }
}


export function useProducts() {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (user?.uid) {
      getUserCompanyId(user.uid).then(setCompanyId);
    } else {
      setCompanyId(null);
    }
  }, [user]);

  useEffect(() => {
    if (!companyId) {
        setProducts([]);
        setLoading(false);
        return;
    };

    setLoading(true);
    const productsCollectionRef = collection(db, `companies/${companyId}/products`);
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
      (error) => {
        console.error("Error fetching products:", error);
        toast({
            title: "Error al cargar productos",
            description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
            variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [companyId, toast]);

  const getProductsCollection = useCallback(() => {
      if (!companyId) {
        toast({
          title: "Error",
          description: "No se ha podido identificar la empresa.",
          variant: "destructive",
        });
        throw new Error("No company ID available");
      }
      return collection(db, `companies/${companyId}/products`);
  }, [companyId, toast]);

  const addProduct = useCallback(
    async (productData: ProductInput) => {
      try {
        const productsCollectionRef = getProductsCollection();
        await addDoc(productsCollectionRef, {
          ...productData,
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
        await updateDoc(productRef, {
            ...productData,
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


  return { products, loading, addProduct, updateProduct, deleteProduct };
}

    