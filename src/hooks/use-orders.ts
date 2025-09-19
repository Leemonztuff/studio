
"use client";

import { useCallback } from "react";
import {
  collection,
  doc,
  serverTimestamp,
  Timestamp,
  getDoc,
  runTransaction,
  orderBy,
  limit,
  getDocs,
  writeBatch,
  addDoc,
  query,
  increment,
  deleteDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company.tsx";
import { useToast } from "./use-toast";
import { useCollection } from "./use-collection";
import { Product } from "./use-products";
import { commitStock, releaseCommittedStock } from "@/services/inventory-service";

interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  clientId: string;
  clientName: string;
  date: Timestamp;
  validUntil?: Timestamp;
  status: "pending" | "completed" | "cancelled";
  items: OrderItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  notes?: string;
  proformaIds?: string[];
  relatedDeliveryNoteId?: string;
  relatedInvoiceId?: string; // NEW
  origin?: 'dashboard' | 'portal';
  warehouseId?: string; // Where stock was committed
}

export type OrderFormValues = {
  clientId: string;
  date: Date;
  validUntil?: Date;
  items: {
    productId: string;
    quantity: number;
    unitPrice: number;
  }[];
  notes?: string;
};

export type OrderUpdateInput = Partial<OrderFormValues>;


export const generateOrderNumber = async (companyId: string): Promise<string> => {
    const ordersCollectionRef = collection(db, `companies/${companyId}/orders`);
    const q = query(ordersCollectionRef, orderBy("orderNumber", "desc"), limit(1));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return "NP-001";
    }
    const lastNumber = querySnapshot.docs[0].data().orderNumber;
    const lastNum = parseInt(lastNumber.split("-")[1]);
    const newNum = (lastNum + 1).toString().padStart(3, "0");
    return `NP-${newNum}`;
};


export function useOrders() {
  const { activeCompany } = useCompany();
  const {
    data: orders,
    loading,
    addItem: baseAddItem,
    updateItem,
  } = useCollection<Order>("orders", "date");
  const { toast } = useToast();

  const getOrdersCollection = useCallback(() => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/orders`);
  }, [activeCompany]);

  const addOrder = useCallback(
    async (orderData: OrderFormValues) => {
      if (!activeCompany) throw new Error("No active company found");

      try {
        await runTransaction(db, async (transaction) => {
          // 1. Get client data
          if (!orderData.clientId) throw new Error("Client ID is missing.");
          const clientRef = doc(db, `companies/${activeCompany.id}/clients`, orderData.clientId);
          const clientSnap = await transaction.get(clientRef);
          if (!clientSnap.exists()) throw new Error("Cliente no encontrado.");
          const clientName = clientSnap.data().name;

          // 2. Process items and get product info
          let subtotal = 0;
          const itemsWithData = [];
          for (const item of orderData.items) {
             const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
             const productSnap = await transaction.get(productRef); // Read products inside transaction
             if (!productSnap.exists()) throw new Error(`Producto no encontrado: ${item.productId}`);
             subtotal += item.quantity * item.unitPrice;
             itemsWithData.push({
               ...item,
               productName: productSnap.data().name,
             });
          }

          // 3. Commit stock using the centralized service
          const warehouseId = await commitStock(transaction, activeCompany.id, orderData.items);

          // 4. Calculate totals
          const taxAmount = subtotal * 0.21;
          const total = subtotal + taxAmount;

          // 5. Create the order document
          const orderNumber = await generateOrderNumber(activeCompany.id);
          const newOrderRef = doc(getOrdersCollection());
          const newOrder: Omit<Order, 'id' | 'createdAt'> = {
            orderNumber,
            clientId: orderData.clientId,
            clientName,
            date: Timestamp.fromDate(orderData.date),
            status: "pending",
            items: itemsWithData,
            subtotal,
            taxAmount,
            total,
            notes: orderData.notes || "",
            origin: 'dashboard',
            proformaIds: [],
            warehouseId, // Store which warehouse has the committed stock
            ...(orderData.validUntil && { validUntil: Timestamp.fromDate(orderData.validUntil) }),
          };
          
          transaction.set(newOrderRef, { ...newOrder, createdAt: serverTimestamp() });
        });

        toast({
          title: "¡Éxito!",
          description: "La nota de pedido se ha creado correctamente y el stock ha sido comprometido.",
        });

      } catch (error: any) {
        console.error("Error adding order: ", error);
        toast({
          title: "Error al crear el pedido",
          description: error.message || "Hubo un problema al guardar los datos.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [getOrdersCollection, toast, activeCompany]
  );

  const updateOrder = useCallback(
    async (orderId: string, orderData: OrderUpdateInput) => {
      if (!activeCompany) throw new Error("No active company found");

      try {
        await runTransaction(db, async (transaction) => {
          const orderRef = doc(getOrdersCollection(), orderId);
          const orderSnap = await transaction.get(orderRef);
          if (!orderSnap.exists()) {
            throw new Error("La nota de pedido no existe.");
          }

          const oldOrderData = orderSnap.data() as Order;
          const newStatus = (orderData as any).status || oldOrderData.status;

          // Logic to release committed stock if order is cancelled
          if (newStatus === 'cancelled' && oldOrderData.status !== 'cancelled' && oldOrderData.warehouseId) {
             await releaseCommittedStock(transaction, activeCompany.id, oldOrderData.items, oldOrderData.warehouseId);
          }
          
          // NOTE: This function does not handle item changes for now. 
          // A full implementation would need to calculate the diff between old and new items.
          // For now, we only handle status changes and basic data updates.

          const clientRef = doc(db, `companies/${activeCompany.id}/clients`, orderData.clientId!);
          const clientSnap = await transaction.get(clientRef);
          if (!clientSnap.exists()) throw new Error("Cliente no encontrado.");
          const clientName = clientSnap.data().name;

          let subtotal = 0;
          const itemsPromises = orderData.items!.map(async (item) => {
            // Not reading product in transaction as we are not updating it here.
            const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
            const productSnap = await getDoc(productRef);
            if (!productSnap.exists()) throw new Error(`Producto no encontrado: ${item.productId}`);
            subtotal += item.quantity * item.unitPrice;
            return { ...item, productName: productSnap.data().name };
          });

          const items = await Promise.all(itemsPromises);
          const taxAmount = subtotal * 0.21;
          const total = subtotal + taxAmount;

          const updatedData: any = {
            ...orderData,
            clientName,
            items,
            subtotal,
            taxAmount,
            total,
            date: Timestamp.fromDate(orderData.date!),
            updatedAt: serverTimestamp(),
          };
          if (orderData.validUntil) {
            updatedData.validUntil = Timestamp.fromDate(orderData.validUntil);
          } else {
            delete updatedData.validUntil;
          }

          transaction.update(orderRef, updatedData);
        });

        toast({
          title: "¡Éxito!",
          description: "La nota de pedido se ha actualizado correctamente.",
        });

      } catch (error: any) {
        console.error("Error updating order: ", error);
        toast({
          title: "Error al actualizar",
          description: error.message || "Hubo un problema al modificar la nota de pedido.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [getOrdersCollection, toast, activeCompany]
  );

  const getOrder = useCallback(async (orderId: string): Promise<Order | null> => {
    try {
      const orderRef = doc(getOrdersCollection(), orderId);
      const docSnap = await getDoc(orderRef);
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as Order;
      }
      return null;
    } catch (error) {
      console.error("Error getting order:", error);
      return null;
    }
  }, [getOrdersCollection]);
  
  const deleteOrder = useCallback(async (orderId: string) => {
    if (!activeCompany) throw new Error("No active company found");
    try {
        await runTransaction(db, async (transaction) => {
            const orderRef = doc(getOrdersCollection(), orderId);
            const orderSnap = await transaction.get(orderRef);
            if (!orderSnap.exists()) {
                throw new Error("La nota de pedido no existe o ya fue eliminada.");
            }
            const orderData = orderSnap.data() as Order;

            // Only release stock if the order was in a state where stock was committed
            if (orderData.status === 'pending' && orderData.warehouseId) {
                await releaseCommittedStock(transaction, activeCompany.id, orderData.items, orderData.warehouseId);
            }

            // Finally, delete the order document
            transaction.delete(orderRef);
        });
         toast({
          title: "Pedido Eliminado",
          description: "El pedido y el stock comprometido han sido revertidos.",
        });
    } catch (error: any) {
         toast({
          title: "Error al eliminar el pedido",
          description: error.message,
          variant: "destructive",
        });
    }
  }, [getOrdersCollection, activeCompany, toast]);


  return { orders, loading, addOrder, updateOrder, deleteOrder, getOrder };
}
