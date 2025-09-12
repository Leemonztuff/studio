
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
  orderBy,
  getDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";

export type SaleStatus = "pending" | "completed" | "cancelled";

// Interface for Sale Items
export interface SaleItem {
  productId: string;
  productName: string; // Denormalized for display
  quantity: number;
  unitPrice: number;
}

export interface SaleItemInput extends Omit<SaleItem, 'productName'> {}

// Interface for Sale data coming from Firestore
export interface Sale {
  id: string;
  clientId: string;
  clientName: string; // Denormalized for display
  date: Timestamp;
  status: SaleStatus;
  items: SaleItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  paymentMethod?: string;
  notes?: string;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

// Interface for new sale data (matches the form values)
export interface SaleInput {
  clientId: string;
  date: Date;
  status: SaleStatus;
  items: SaleItemInput[];
  paymentMethod?: string;
  notes?: string;
}

export type SaleUpdateInput = Partial<SaleInput>;

export function useSales() {
  const { activeCompany } = useCompany();
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const getSalesCollection = useCallback(() => {
    if (!activeCompany) {
      toast({
        title: "Error",
        description: "No se ha podido identificar la empresa.",
        variant: "destructive",
      });
      throw new Error("No company ID available");
    }
    return collection(db, `companies/${activeCompany.id}/sales`);
  }, [activeCompany, toast]);
  
  useEffect(() => {
    if (!activeCompany) {
      setSales([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const salesCollectionRef = getSalesCollection();
    const q = query(salesCollectionRef, orderBy("date", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const salesData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        } as Sale));
        setSales(salesData);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching sales:", error);
        toast({
          title: "Error al cargar ventas",
          description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
          variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCompany, toast, getSalesCollection]);

  // Helper to get client name
  const getClientName = async (clientId: string): Promise<string> => {
      if (!activeCompany) return "N/A";
      const clientDocRef = doc(db, `companies/${activeCompany.id}/clients`, clientId);
      const clientDoc = await getDoc(clientDocRef);
      return clientDoc.exists() ? clientDoc.data().name : "Cliente no encontrado";
  }

  // Helper to get product details
  const getProductDetails = async (productId: string): Promise<{name: string, price: number}> => {
    if(!activeCompany) return {name: "N/A", price: 0};
    const productDocRef = doc(db, `companies/${activeCompany.id}/products`, productId);
    const productDoc = await getDoc(productDocRef);
    if (!productDoc.exists()) throw new Error(`Product with id ${productId} not found`);
    const productData = productDoc.data();
    return { name: productData.name, price: productData.price };
  }

  const addSale = useCallback(
    async (saleData: SaleInput) => {
      try {
        const salesCollectionRef = getSalesCollection();
        const clientName = await getClientName(saleData.clientId);
        
        let subtotal = 0;
        const processedItems: SaleItem[] = await Promise.all(
            saleData.items.map(async (item) => {
                const productDetails = await getProductDetails(item.productId);
                subtotal += item.quantity * productDetails.price;
                return {
                    ...item,
                    productName: productDetails.name,
                    unitPrice: productDetails.price,
                };
            })
        );
        
        const taxAmount = subtotal * 0.21;
        const total = subtotal + taxAmount;

        await addDoc(salesCollectionRef, {
          ...saleData,
          clientName,
          items: processedItems,
          subtotal,
          taxAmount,
          total,
          date: Timestamp.fromDate(saleData.date),
          createdAt: serverTimestamp(),
        });
        toast({
          title: "¡Éxito!",
          description: "La venta se ha añadido correctamente.",
        });
      } catch (error) {
        console.error("Error adding sale: ", error);
        toast({
          title: "Error al añadir venta",
          description: "Hubo un problema al crear la venta.",
          variant: "destructive",
        });
      }
    },
    [getSalesCollection, toast, activeCompany?.id]
  );

  const updateSale = useCallback(
    async (saleId: string, saleData: SaleUpdateInput) => {
      try {
        const salesCollectionRef = getSalesCollection();
        const saleRef = doc(salesCollectionRef, saleId);
        
        const updatePayload: any = { ...saleData };

        if (saleData.clientId) {
            updatePayload.clientName = await getClientName(saleData.clientId);
        }

        if (saleData.items) {
             let subtotal = 0;
            const processedItems: SaleItem[] = await Promise.all(
                saleData.items.map(async (item) => {
                    const productDetails = await getProductDetails(item.productId);
                    subtotal += item.quantity * productDetails.price;
                    return {
                        ...item,
                        productName: productDetails.name,
                        unitPrice: productDetails.price,
                    };
                })
            );
            updatePayload.items = processedItems;
            updatePayload.subtotal = subtotal;
            updatePayload.taxAmount = subtotal * 0.21;
            updatePayload.total = subtotal + updatePayload.taxAmount;
        }

        if(saleData.date && saleData.date instanceof Date) {
            updatePayload.date = Timestamp.fromDate(saleData.date);
        }

        await updateDoc(saleRef, {
          ...updatePayload,
          updatedAt: serverTimestamp(),
        });

        toast({
          title: "¡Éxito!",
          description: "La venta se ha actualizado correctamente.",
        });
      } catch (error) {
        console.error("Error updating sale: ", error);
        toast({
          title: "Error al actualizar",
          description: "Hubo un problema al modificar la venta.",
          variant: "destructive",
        });
      }
    },
    [getSalesCollection, toast, activeCompany?.id]
  );

  const deleteSale = useCallback(
    async (saleId: string) => {
      try {
        const salesCollectionRef = getSalesCollection();
        const saleRef = doc(salesCollectionRef, saleId);
        await deleteDoc(saleRef);
        toast({
          title: "Venta Eliminada",
          description: "La venta ha sido eliminada correctamente.",
        });
      } catch (error) {
        console.error("Error deleting sale: ", error);
        toast({
          title: "Error al eliminar",
          description: "Hubo un problema al eliminar la venta.",
          variant: "destructive",
        });
      }
    },
    [getSalesCollection, toast]
  );

  return { sales, loading, addSale, updateSale, deleteSale };
}

    