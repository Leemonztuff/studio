
"use client";

import { useState, useEffect, useCallback } from "react";
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  doc,
  getDoc,
} from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "./use-toast";
import type { User } from "./use-auth";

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
  createdAt: any; // Firestore timestamp
}

type ProductInput = Omit<Product, "id" | "createdAt">;

interface UserWithCompany extends User {
    activeCompanyId?: string;
}

// Mock function to get user company. In a real app, this would be part of the user's profile.
async function getUserCompanyId(userId: string): Promise<string | null> {
    const userDocRef = doc(db, "users", userId);
    const userDoc = await getDoc(userDocRef);

    if (userDoc.exists()) {
        const userData = userDoc.data() as UserWithCompany;
        // This is a simplification. In a real multi-company scenario,
        // you would have a way for the user to select their active company.
        // We'll assume the first role entry is the active company.
        if (userData.roles && Object.keys(userData.roles).length > 0) {
            return Object.keys(userData.roles)[0];
        }
    }
    // Fallback/Demo company ID if user has no roles or company assigned.
    // In a real app, you would force the user to create or join a company after sign-up.
    console.warn("User has no company assigned. Using a fallback ID for demonstration. This is not for production.");
    return "demo-company-123";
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
        setLoading(false);
        setProducts([]);
        return;
    };

    setLoading(true);
    const productsCollectionRef = collection(db, `companies/${companyId}/products`);
    const q = query(productsCollectionRef);

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const productsData: Product[] = [];
        querySnapshot.forEach((doc) => {
          productsData.push({ id: doc.id, ...doc.data() } as Product);
        });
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

  const addProduct = useCallback(
    async (productData: ProductInput) => {
      if (!companyId) {
        toast({
            title: "Error",
            description: "No se ha podido identificar la empresa. No se puede guardar el producto.",
            variant: "destructive",
        });
        return;
      }
      setLoading(true);
      try {
        const productsCollectionRef = collection(db, `companies/${companyId}/products`);
        await addDoc(productsCollectionRef, {
          ...productData,
          createdAt: serverTimestamp(),
        });
        toast({
          title: "¡Éxito!",
          description: "El producto se ha guardado correctamente.",
        });
      } catch (error) {
        console.error("Error adding product: ", error);
        toast({
            title: "Error al guardar",
            description: "Hubo un problema al crear el producto. Inténtalo de nuevo.",
            variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    },
    [companyId, toast]
  );

  return { products, loading, addProduct };
}

    