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
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";
import { Proforma } from "./use-proformas";
import { useCollection } from "./use-collection";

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
  relatedDeliveryNoteId?: string;
  origin?: 'dashboard' | 'portal';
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
  isProforma: boolean;
};

export type OrderUpdateInput = Partial<Omit<OrderFormValues, 'isProforma'>>;

export function useOrders() {
  const { activeCompany } = useCompany();
  const {
    data: orders,
    loading,
    addItem,
    updateItem,
    deleteItem: deleteOrder,
  } = useCollection<Order>("orders");
  const { toast } = useToast();

  const getOrdersCollection = useCallback(() => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/orders`);
  }, [activeCompany]);

  const getProformasCollection = useCallback(() => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/proforma_invoices`);
  }, [activeCompany]);

  const generateOrderNumber = async (companyId: string): Promise<string> => {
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

  const addOrder = useCallback(
    async (orderData: OrderFormValues) => {
      if (!activeCompany) throw new Error("No active company found");
      const batch = writeBatch(db);

      try {
        if (!orderData.clientId) throw new Error("Client ID is missing.");
        const clientRef = doc(db, `companies/${activeCompany.id}/clients`, orderData.clientId);
        const clientSnap = await getDoc(clientRef);
        if (!clientSnap.exists()) throw new Error("Cliente no encontrado.");

        const clientName = clientSnap.data().name;

        let subtotal = 0;
        const itemsPromises = orderData.items.map(async (item) => {
          const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
          const productSnap = await getDoc(productRef);
          if (!productSnap.exists()) throw new Error(`Producto no encontrado: ${item.productId}`);

          subtotal += item.quantity * item.unitPrice;
          return {
            ...item,
            productName: productSnap.data().name,
          };
        });

        const items = await Promise.all(itemsPromises);
        const taxAmount = subtotal * 0.21; // Assuming 21% tax
        const total = subtotal + taxAmount;

        if (orderData.isProforma) {
          const proformasCollectionRef = getProformasCollection();
          const newProformaRef = doc(proformasCollectionRef);
          const newProforma: Omit<Proforma, 'id' | 'createdAt'> = {
            clientId: orderData.clientId,
            clientName,
            date: Timestamp.fromDate(orderData.date),
            status: "pending",
            items,
            subtotal,
            taxAmount,
            total,
            notes: orderData.notes,
          };
          if (!newProforma.notes) {
            delete newProforma.notes;
          }
          batch.set(newProformaRef, newProforma);
          toast({
            title: "¡Éxito!",
            description: "La factura proforma se ha creado correctamente.",
          });
        } else {
          const orderNumber = await generateOrderNumber(activeCompany.id);
          const newOrder: Omit<Order, 'id' | 'createdAt'> = {
            orderNumber,
            clientId: orderData.clientId,
            clientName,
            date: Timestamp.fromDate(orderData.date),
            status: "pending",
            items,
            subtotal,
            taxAmount,
            total,
            notes: orderData.notes || "",
            origin: 'dashboard',
            ...(orderData.validUntil && { validUntil: Timestamp.fromDate(orderData.validUntil) }),
          };
          // Using addDoc directly instead of the hook to avoid context issues if called from public page
          const ordersCollectionRef = getOrdersCollection();
          await addDoc(ordersCollectionRef, { ...newOrder, createdAt: serverTimestamp() });
           toast({
                title: "¡Éxito!",
                description: "La nota de pedido se ha creado correctamente.",
            });
        }

        await batch.commit();

      } catch (error: any) {
        console.error("Error adding document: ", error);
        toast({
          title: "Error al crear el documento",
          description: error.message || "Hubo un problema al guardar los datos.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [getOrdersCollection, getProformasCollection, toast, activeCompany]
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
          if (!orderData.clientId) throw new Error("Client ID is missing.");
          const clientRef = doc(db, `companies/${activeCompany.id}/clients`, orderData.clientId);
          const clientSnap = await transaction.get(clientRef);
          if (!clientSnap.exists()) throw new Error("Cliente no encontrado.");

          const clientName = clientSnap.data().name;

          let subtotal = 0;
          const itemsPromises = orderData.items!.map(async (item) => {
            const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
            const productSnap = await getDoc(productRef);
            if (!productSnap.exists()) throw new Error(`Producto no encontrado: ${item.productId}`);

            subtotal += item.quantity * item.unitPrice;
            return {
              ...item,
              productName: productSnap.data().name,
            };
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
          };

          if (orderData.validUntil) {
            updatedData.validUntil = Timestamp.fromDate(orderData.validUntil);
          } else {
            updatedData.validUntil = null;
          }

          await updateItem(orderId, updatedData);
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
    [updateItem, toast, activeCompany, getOrdersCollection]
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

  return { orders, loading, addOrder, updateOrder, deleteOrder, getOrder, generateOrderNumber };
}
