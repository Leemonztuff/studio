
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
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";
import { Product } from "./use-products";
import { Client } from "./use-clients";

export type SaleStatus = "pending" | "completed" | "cancelled";

// Interface for Sale Items
export interface SaleItem {
  productId: string;
  productName: string; // Denormalized for display
  quantity: number;
  unitPrice: number;
  type: 'product' | 'service'; // To know if it should generate a shipment
}

export interface SaleItemInput extends Omit<SaleItem, 'productName' | 'type'> {}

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

  const getCollectionRef = useCallback((collectionName: string) => {
    if (!activeCompany) {
      toast({
        title: "Error",
        description: "No se ha podido identificar la empresa.",
        variant: "destructive",
      });
      throw new Error("No company ID available");
    }
    return collection(db, `companies/${activeCompany.id}/${collectionName}`);
  }, [activeCompany, toast]);
  
  useEffect(() => {
    if (!activeCompany) {
      setSales([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const salesCollectionRef = getCollectionRef("sales");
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
  }, [activeCompany, toast, getCollectionRef]);

  // Helper to get client details
  const getClientDetails = async (clientId: string): Promise<Client | null> => {
      if (!activeCompany) return null;
      const clientDocRef = doc(db, `companies/${activeCompany.id}/clients`, clientId);
      const clientDoc = await getDoc(clientDocRef);
      return clientDoc.exists() ? clientDoc.data() as Client : null;
  }

  // Helper to get product details
  const getProductDetails = async (productId: string): Promise<Product | null> => {
    if(!activeCompany) return null;
    const productDocRef = doc(db, `companies/${activeCompany.id}/products`, productId);
    const productDoc = await getDoc(productDocRef);
    return productDoc.exists() ? productDoc.data() as Product : null;
  }

  // Helper function to create a shipment if needed
  const createShipmentIfNeeded = async (sale: Sale) => {
      const hasPhysicalProducts = sale.items.some(item => item.type === 'product');
      if (sale.status !== 'completed' || !hasPhysicalProducts) {
          return;
      }
      
      const clientDetails = await getClientDetails(sale.clientId);
      if (!clientDetails) return;

      const shipmentsCollectionRef = getCollectionRef("shipments");
      await addDoc(shipmentsCollectionRef, {
          saleId: sale.id,
          saleNumber: `VTA-${sale.id.substring(0, 5).toUpperCase()}`, // Example sale number
          clientId: sale.clientId,
          clientName: sale.clientName,
          shippingAddress: clientDetails.address || "Dirección no especificada",
          transportCompany: "A Asignar",
          trackingNumber: "",
          status: "pending",
          dispatchDate: sale.date,
          createdAt: serverTimestamp(),
      });

       toast({
          title: "Envío Generado",
          description: `Se ha creado un nuevo envío para la venta a ${sale.clientName}.`,
          className: "bg-blue-500 text-white"
        });
  };

  const addSale = useCallback(
    async (saleData: SaleInput) => {
      setLoading(true);
      try {
        const batch = writeBatch(db);
        const salesCollectionRef = getCollectionRef("sales");
        const newSaleRef = doc(salesCollectionRef);

        const clientDetails = await getClientDetails(saleData.clientId);
        if (!clientDetails) throw new Error("Client not found");
        
        let subtotal = 0;
        const processedItems: SaleItem[] = await Promise.all(
            saleData.items.map(async (item) => {
                const productDetails = await getProductDetails(item.productId);
                if (!productDetails) throw new Error(`Product ${item.productId} not found`);
                subtotal += item.quantity * productDetails.price;
                return {
                    productId: item.productId,
                    quantity: item.quantity,
                    productName: productDetails.name,
                    unitPrice: productDetails.price,
                    type: productDetails.type,
                };
            })
        );
        
        const taxAmount = subtotal * 0.21;
        const total = subtotal + taxAmount;
        
        const newSale: Omit<Sale, 'id' | 'createdAt'> = {
          ...saleData,
          clientName: clientDetails.name,
          items: processedItems,
          subtotal,
          taxAmount,
          total,
          date: Timestamp.fromDate(saleData.date),
        };

        batch.set(newSaleRef, { ...newSale, createdAt: serverTimestamp() });
        await batch.commit();

        // Now create shipment with the final sale data
        await createShipmentIfNeeded({ ...newSale, id: newSaleRef.id });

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
      } finally {
        setLoading(false);
      }
    },
    [getCollectionRef, toast]
  );

  const updateSale = useCallback(
    async (saleId: string, saleData: SaleUpdateInput) => {
       setLoading(true);
      try {
        const salesCollectionRef = getCollectionRef("sales");
        const saleRef = doc(salesCollectionRef, saleId);
        
        const updatePayload: any = { ...saleData };

        if (saleData.clientId) {
            const clientDetails = await getClientDetails(saleData.clientId);
            if (!clientDetails) throw new Error("Client not found");
            updatePayload.clientName = clientDetails.name;
        }

        if (saleData.items) {
             let subtotal = 0;
            const processedItems: SaleItem[] = await Promise.all(
                saleData.items.map(async (item) => {
                    const productDetails = await getProductDetails(item.productId);
                    if (!productDetails) throw new Error(`Product ${item.productId} not found`);
                    subtotal += item.quantity * productDetails.price;
                    return {
                        productId: item.productId,
                        quantity: item.quantity,
                        productName: productDetails.name,
                        unitPrice: productDetails.price,
                        type: productDetails.type,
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

        const updatedSaleDoc = await getDoc(saleRef);
        const finalSaleData = { id: saleId, ...updatedSaleDoc.data() } as Sale;
        await createShipmentIfNeeded(finalSaleData);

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
      } finally {
          setLoading(false);
      }
    },
    [getCollectionRef, toast]
  );

  const deleteSale = useCallback(
    async (saleId: string) => {
      try {
        const salesCollectionRef = getCollectionRef("sales");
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
    [getCollectionRef, toast]
  );

  return { sales, loading, addSale, updateSale, deleteSale };
}
