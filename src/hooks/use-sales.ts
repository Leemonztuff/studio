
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
  increment,
  runTransaction,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";
import { Product } from "./use-products";
import { Client } from "./use-clients";
import { Quote } from "./use-quotes";

export type SaleStatus = "pending" | "completed" | "cancelled";

// Interface for Sale Items
export interface SaleItem {
  productId: string;
  productName: string; // Denormalized for display
  quantity: number;
  unitPrice: number;
  type: 'product' | 'service'; // To know if it should generate a shipment
}

export interface SaleItemInput extends Omit<SaleItem, 'productName' | 'unitPrice' | 'type'> {}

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

// Helper to manage stock updates within a transaction
const manageStockUpdates = async (
    batch: any,
    companyId: string,
    items: SaleItem[],
    operation: 'decrease' | 'increase'
) => {
    const multiplier = operation === 'decrease' ? -1 : 1;
    for (const item of items) {
        if (item.type === 'product') {
            const productRef = doc(db, `companies/${companyId}/products`, item.productId);
            batch.update(productRef, { stock: increment(item.quantity * multiplier) });
        }
    }
};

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
  const getClientDetails = async (clientId: string): Promise<Client & { id: string } | null> => {
      if (!activeCompany) return null;
      const clientDocRef = doc(db, `companies/${activeCompany.id}/clients`, clientId);
      const clientDoc = await getDoc(clientDocRef);
      return clientDoc.exists() ? { id: clientDoc.id, ...clientDoc.data() } as Client & { id: string } : null;
  }

  // Helper to get product details
  const getProductDetails = async (productId: string): Promise<Product & { id: string } | null> => {
    if(!activeCompany) return null;
    const productDocRef = doc(db, `companies/${activeCompany.id}/products`, productId);
    const productDoc = await getDoc(productDocRef);
    return productDoc.exists() ? { id: productDoc.id, ...productDoc.data() } as Product & { id: string } : null;
  }

  // Helper function to create a shipment if needed
  const createShipmentIfNeeded = async (batch: any, sale: Sale, companyId: string) => {
      const hasPhysicalProducts = sale.items.some(item => item.type === 'product');
      if (sale.status !== 'completed' || !hasPhysicalProducts) {
          return;
      }
      
      const clientDetails = await getClientDetails(sale.clientId);
      if (!clientDetails) return;

      const shipmentsCollectionRef = collection(db, `companies/${companyId}/shipments`);
      const newShipmentRef = doc(shipmentsCollectionRef); // Create a new ref for the shipment

      batch.set(newShipmentRef, {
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
      if (!activeCompany) return;
      setLoading(true);
      const batch = writeBatch(db);
      
      try {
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
        
        // --- Integrations ---
        if (newSale.status === 'completed') {
          // 1. Update stock
          await manageStockUpdates(batch, activeCompany.id, newSale.items, 'decrease');
          // 2. Update client aggregate data
          const clientRef = doc(db, `companies/${activeCompany.id}/clients`, newSale.clientId);
          batch.update(clientRef, {
              totalSpent: increment(total),
              lastPurchaseDate: newSale.date,
          });
          // 3. Create shipment if needed
          await createShipmentIfNeeded(batch, { ...newSale, id: newSaleRef.id }, activeCompany.id);
        }
        
        await batch.commit();

        toast({
          title: "¡Éxito!",
          description: "La venta se ha añadido correctamente.",
        });
      } catch (error) {
        console.error("Error adding sale: ", error);
        toast({
          title: "Error al añadir venta",
          description: "Hubo un problema al crear la venta. El stock no fue modificado.",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    },
    [getCollectionRef, toast, activeCompany]
  );

  const addSaleFromQuote = useCallback(async (quote: Quote) => {
    if (!activeCompany) return;
    setLoading(true);

    try {
      await runTransaction(db, async (transaction) => {
        const quoteRef = doc(db, `companies/${activeCompany.id}/quotes`, quote.id);
        const currentQuoteSnap = await transaction.get(quoteRef);

        if (!currentQuoteSnap.exists() || currentQuoteSnap.data().status === 'accepted') {
          throw new Error("Este presupuesto ya ha sido aceptado o no existe.");
        }

        const salesCollectionRef = getCollectionRef("sales");
        const newSaleRef = doc(salesCollectionRef);

        const saleData: Omit<Sale, 'id' | 'createdAt' | 'updatedAt'> = {
          clientId: quote.clientId,
          clientName: quote.clientName,
          date: Timestamp.now(), // La venta se crea hoy
          status: 'completed', // Se crea como completada por defecto
          items: await Promise.all(quote.items.map(async (item) => {
            const product = await getProductDetails(item.productId);
            return { ...item, type: product?.type || 'product' };
          })),
          subtotal: quote.subtotal,
          taxAmount: quote.taxAmount,
          total: quote.total,
          paymentMethod: 'pending',
          notes: `Venta generada desde el presupuesto: ${quote.quoteNumber}.\n\nNotas originales:\n${quote.notes || ''}`,
        };

        transaction.set(newSaleRef, { ...saleData, createdAt: serverTimestamp() });
        transaction.update(quoteRef, { status: 'accepted', relatedSaleId: newSaleRef.id });

        const batch = writeBatch(db); // Use a separate batch for non-transactional stock/client updates
        
        // Stock and Client updates
        await manageStockUpdates(batch, activeCompany.id, saleData.items, 'decrease');
        const clientRef = doc(db, `companies/${activeCompany.id}/clients`, saleData.clientId);
        batch.update(clientRef, {
            totalSpent: increment(saleData.total),
            lastPurchaseDate: saleData.date,
        });

        await createShipmentIfNeeded(batch, { ...saleData, id: newSaleRef.id }, activeCompany.id);
        await batch.commit();
      });

      toast({
        title: "¡Conversión Exitosa!",
        description: `El presupuesto ${quote.quoteNumber} se ha convertido en una nueva venta.`,
      });

    } catch (error: any) {
      console.error("Error converting quote to sale: ", error);
      toast({
        title: "Error en la Conversión",
        description: error.message || "Hubo un problema al convertir el presupuesto.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [getCollectionRef, toast, activeCompany]);

  const updateSale = useCallback(
    async (saleId: string, saleData: SaleUpdateInput) => {
       if (!activeCompany) return;
       setLoading(true);
       const batch = writeBatch(db);

      try {
        const salesCollectionRef = getCollectionRef("sales");
        const saleRef = doc(salesCollectionRef, saleId);
        const originalSaleSnap = await getDoc(saleRef);
        if (!originalSaleSnap.exists()) throw new Error("Sale not found");
        const originalSale = originalSaleSnap.data() as Sale;

        const updatePayload: any = { ...saleData };

        if (saleData.clientId && saleData.clientId !== originalSale.clientId) {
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

        batch.update(saleRef, { ...updatePayload, updatedAt: serverTimestamp() });
        
        const finalSaleData = { ...originalSale, ...updatePayload, id: saleId } as Sale;

        // --- Stock and Client Data Integration on Status Change ---
        const newStatus = saleData.status;
        const oldStatus = originalSale.status;

        if (newStatus && newStatus !== oldStatus) {
            // Case 1: From PENDING/CANCELLED to COMPLETED -> Decrease stock
            if (newStatus === 'completed') {
                await manageStockUpdates(batch, activeCompany.id, finalSaleData.items, 'decrease');
                
                const clientRef = doc(db, `companies/${activeCompany.id}/clients`, finalSaleData.clientId);
                batch.update(clientRef, {
                    totalSpent: increment(finalSaleData.total),
                    lastPurchaseDate: finalSaleData.date,
                });
                await createShipmentIfNeeded(batch, finalSaleData, activeCompany.id);
            }
            // Case 2: From COMPLETED to CANCELLED/PENDING -> Increase stock
            else if (oldStatus === 'completed') {
                await manageStockUpdates(batch, activeCompany.id, originalSale.items, 'increase');
                
                const clientRef = doc(db, `companies/${activeCompany.id}/clients`, originalSale.clientId);
                batch.update(clientRef, {
                    totalSpent: increment(-originalSale.total)
                });
                // Note: We don't delete the shipment, it should be manually cancelled.
            }
        }


        await batch.commit();

        toast({
          title: "¡Éxito!",
          description: "La venta se ha actualizado correctamente.",
        });
      } catch (error) {
        console.error("Error updating sale: ", error);
        toast({
          title: "Error al actualizar",
          description: "Hubo un problema al modificar la venta. El stock no ha sido afectado.",
          variant: "destructive",
        });
      } finally {
          setLoading(false);
      }
    },
    [getCollectionRef, toast, activeCompany]
  );

  const deleteSale = useCallback(
    async (saleId: string) => {
      // Important: Deleting a sale should revert stock if it was completed.
      if (!activeCompany) return;
      const batch = writeBatch(db);
      try {
        const salesCollectionRef = getCollectionRef("sales");
        const saleRef = doc(salesCollectionRef, saleId);
        const saleSnap = await getDoc(saleRef);
        if (!saleSnap.exists()) throw new Error("Sale not found");
        const saleToDelete = saleSnap.data() as Sale;

        // If the sale was completed, revert stock and client data
        if (saleToDelete.status === 'completed') {
            await manageStockUpdates(batch, activeCompany.id, saleToDelete.items, 'increase');
            const clientRef = doc(db, `companies/${activeCompany.id}/clients`, saleToDelete.clientId);
            batch.update(clientRef, { totalSpent: increment(-saleToDelete.total) });
        }
        
        batch.delete(saleRef);
        await batch.commit();
        
        toast({
          title: "Venta Eliminada",
          description: "La venta ha sido eliminada y el stock ha sido ajustado si fue necesario.",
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
    [getCollectionRef, toast, activeCompany]
  );

  return { sales, loading, addSale, updateSale, deleteSale, addSaleFromQuote };
}
