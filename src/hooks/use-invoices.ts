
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
  increment,
  writeBatch,
  WriteBatch,
  Transaction,
  query,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company.tsx";
import { useToast } from "./use-toast";
import type { DeliveryNote } from "./use-delivery-notes";
import type { Order } from "./use-orders";
import { useCollection } from "./use-collection";
import { useWarehouses } from "./use-warehouses";

interface InvoiceItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  type: "product" | "service";
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  date: Timestamp;
  status: "pending" | "paid" | "cancelled" | "partially_paid";
  items: InvoiceItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  totalPaid: number;
  pendingAmount: number;
  paymentMethod?: "cash" | "credit_card" | "bank_transfer" | "other";
  orderId?: string;
  deliveryNoteId?: string;
  notes?: string;
  createdAt: Timestamp;
}

export type InvoiceFormValues = {
  clientId: string;
  date: Date;
  items: {
    productId: string;
    quantity: number;
    unitPrice: number;
  }[];
  status: Invoice['status'];
  paymentMethod?: Invoice['paymentMethod'];
};

export type InvoiceUpdateInput = Partial<InvoiceFormValues>;

export function useInvoices() {
  const { activeCompany } = useCompany();
  const {
    data: invoices,
    loading,
    error,
  } = useCollection<Invoice>("invoices");
  const { toast } = useToast();

  const getCollection = useCallback((collectionName: string) => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/${collectionName}`);
  }, [activeCompany]);


  const generateInvoiceNumber = async (): Promise<string> => {
    const invoicesCollectionRef = getCollection("invoices");
    const q = query(invoicesCollectionRef, orderBy("invoiceNumber", "desc"), limit(1));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return "0011-00000001";
    }
    const lastNumber = querySnapshot.docs[0].data().invoiceNumber;
    const parts = lastNumber.split('-').map(Number);
    if (parts.length !== 2) return "0011-00000001";

    let nextNum = parts[1] + 1;
    let nextPointOfSale = parts[0];

    if (nextNum > 99999999) {
      nextNum = 1;
      nextPointOfSale += 1;
    }

    return `${String(nextPointOfSale).padStart(4, '0')}-${String(nextNum).padStart(8, '0')}`;
  };

  const addInvoice = useCallback(
    async (invoiceData: InvoiceFormValues) => {
      if (!activeCompany) throw new Error("No active company found");

      try {
        await runTransaction(db, async (transaction) => {
            const clientRef = doc(getCollection("clients"), invoiceData.clientId);
            const clientSnap = await transaction.get(clientRef);
            if (!clientSnap.exists()) throw new Error("Client not found");

            const clientName = clientSnap.data().name;

            let subtotal = 0;
            const itemsPromises = invoiceData.items.map(async (item) => {
              const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
              const productSnap = await getDoc(productRef); 
              if (!productSnap.exists()) throw new Error(`Product ${item.productId} not found`);

              const productData = productSnap.data();
              subtotal += item.quantity * item.unitPrice;
              return {
                ...item,
                productName: productData.name,
                type: productData.type as 'product' | 'service'
              };
            });

            const items = await Promise.all(itemsPromises);
            const taxAmount = subtotal * 0.21;
            const total = subtotal + taxAmount;
            const isPaid = invoiceData.status === 'paid';

            const invoiceNumber = await generateInvoiceNumber();
            const newInvoiceRef = doc(getCollection("invoices"));
            
            const newInvoice: Omit<Invoice, 'id' | 'createdAt'> = {
              invoiceNumber,
              clientId: invoiceData.clientId,
              clientName,
              date: Timestamp.fromDate(invoiceData.date),
              status: isPaid ? 'paid' : "pending",
              paymentMethod: invoiceData.paymentMethod,
              items,
              subtotal,
              taxAmount,
              total,
              totalPaid: isPaid ? total : 0,
              pendingAmount: isPaid ? 0 : total,
            };
            
            transaction.set(newInvoiceRef, { ...newInvoice, createdAt: serverTimestamp() });
            
            // Update client balance (debit) only if not paid
            if (!isPaid) {
                transaction.update(clientRef, { balance: increment(-total) });
            }

            // NOTE: Stock is now only handled by Delivery Notes
        });

      } catch (error) {
        console.error("Error adding document: ", error);
        toast({
          title: "Error al crear la factura",
          description: "Hubo un problema al guardar los datos.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [activeCompany, toast, getCollection]
  );

  const updateInvoice = useCallback(
    async (invoiceId: string, invoiceData: InvoiceUpdateInput) => {
      if (!activeCompany) throw new Error("No active company found");
      const invoiceRef = doc(getCollection("invoices"), invoiceId);

      try {
        await runTransaction(db, async (transaction) => {
          const invoiceSnap = await transaction.get(invoiceRef);
          if (!invoiceSnap.exists()) throw new Error("Factura no encontrada.");

          const oldData = invoiceSnap.data() as Invoice;
          const oldClientId = oldData.clientId;
          const oldStatus = oldData.status;

          // Revert old client balance if it was pending or partially paid
          if(oldStatus !== 'paid' && oldStatus !== 'cancelled') {
             const oldClientRef = doc(getCollection("clients"), oldClientId);
             transaction.update(oldClientRef, { balance: increment(oldData.pendingAmount) });
          }
         
          // NOTE: Stock is no longer handled by invoices. Reverting stock logic removed.

          const items = invoiceData.items ? await Promise.all(invoiceData.items.map(async (item) => {
            const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
            const productSnap = await getDoc(productRef);
            if (!productSnap.exists()) throw new Error(`Producto ${item.productId} no encontrado`);
            const productData = productSnap.data();
            return { ...item, productName: productData.name, type: productData.type as 'product' | 'service' };
          })) : oldData.items;

          const subtotal = items.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
          const taxAmount = subtotal * 0.21;
          const total = subtotal + taxAmount;
          
          let clientName = oldData.clientName;
          let newClientId = oldData.clientId;
          
          if (invoiceData.clientId && invoiceData.clientId !== oldClientId) {
             const clientSnap = await transaction.get(doc(getCollection("clients"), invoiceData.clientId!));
             if (clientSnap.exists()) {
               clientName = clientSnap.data().name;
               newClientId = clientSnap.id;
             }
          }
          
          const newStatus = invoiceData.status || oldData.status;
          const isPaidNow = newStatus === 'paid';
          const totalPaid = isPaidNow ? total : oldData.totalPaid;
          const pendingAmount = total - totalPaid;

          const updatedData: any = {
            ...invoiceData,
            items, subtotal, taxAmount, total, pendingAmount, totalPaid,
            clientName, clientId: newClientId,
            date: invoiceData.date ? Timestamp.fromDate(invoiceData.date) : oldData.date,
          };
          delete updatedData.id;
          
          transaction.update(invoiceRef, updatedData);
          
          // Apply new client balance
          if (newStatus !== 'paid' && newStatus !== 'cancelled') {
            const newClientRef = doc(getCollection("clients"), newClientId);
            transaction.update(newClientRef, { balance: increment(-pendingAmount) });
          }

          // NOTE: Stock is no longer handled by invoices. Stock update logic removed.
          
        });

      } catch (error: any) {
        console.error("Error updating invoice: ", error);
        toast({
          title: "Error al actualizar",
          description: error.message || "Hubo un problema al modificar la factura.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [getCollection, toast, activeCompany]
  );
  
  const createInvoiceFromDeliveryNote = useCallback(async (deliveryNote: DeliveryNote) => {
    if (!activeCompany) throw new Error("No active company found");
    try {
        await runTransaction(db, async (transaction) => {
            const deliveryNoteRef = doc(db, `companies/${activeCompany.id}/delivery_notes`, deliveryNote.id);
            const deliveryNoteSnap = await transaction.get(deliveryNoteRef);
            if (!deliveryNoteSnap.exists() || deliveryNoteSnap.data().relatedInvoiceId) {
                throw new Error("El remito ya ha sido facturado.");
            }
            
            const subtotal = deliveryNote.items.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
            const taxAmount = subtotal * 0.21;
            const total = subtotal + taxAmount;

            const invoiceNumber = await generateInvoiceNumber();
            const newInvoiceRef = doc(getCollection("invoices"));
            
            const clientRef = doc(getCollection("clients"), deliveryNote.clientId);

            const itemsWithTypes = await Promise.all(deliveryNote.items.map(async item => {
                const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
                const productSnap = await getDoc(productRef); // Using getDoc is fine here as we are not modifying the product
                return { ...item, type: productSnap.exists() ? productSnap.data().type : 'product' };
            }));

            const newInvoice: Omit<Invoice, 'id'|'createdAt'> = {
                invoiceNumber,
                clientId: deliveryNote.clientId,
                clientName: deliveryNote.clientName,
                date: serverTimestamp() as Timestamp,
                status: 'pending',
                items: itemsWithTypes,
                subtotal,
                taxAmount,
                total,
                totalPaid: 0,
                pendingAmount: total,
                deliveryNoteId: deliveryNote.id,
            };
            
            transaction.set(newInvoiceRef, { ...newInvoice, createdAt: serverTimestamp() });
            transaction.update(deliveryNoteRef, { relatedInvoiceId: newInvoiceRef.id });
            transaction.update(clientRef, { balance: increment(-total) });
        });
         toast({
          title: "Factura Generada",
          description: `Se creó una factura a partir del remito ${deliveryNote.deliveryNoteNumber}.`,
        });

    } catch(e: any) {
         toast({
          title: "Error al Facturar",
          description: e.message || "No se pudo generar la factura desde el remito.",
          variant: "destructive",
        });
        throw e;
    }
  }, [activeCompany, getCollection, toast]);

  const getInvoice = useCallback(async (invoiceId: string): Promise<Invoice | null> => {
    if (!activeCompany) return null;
    try {
      const invoiceRef = doc(getCollection("invoices"), invoiceId);
      const docSnap = await getDoc(invoiceRef);
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as Invoice;
      }
      return null;
    } catch (error) {
      console.error("Error getting invoice:", error);
      return null;
    }
  }, [activeCompany, getCollection]);

  const createInvoiceFromOrder = useCallback(async (order: Order) => {
    if (!activeCompany) throw new Error("No active company found");
    try {
      // --- 1. Perform all reads outside the transaction ---
      const invoiceNumber = await generateInvoiceNumber();
      
      const itemsWithTypes = await Promise.all(order.items.map(async item => {
        const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
        const productSnap = await getDoc(productRef);
        return { ...item, type: productSnap.exists() ? (productSnap.data().type as 'product' | 'service') : 'product' };
      }));

      // --- 2. Execute the transaction with writes only (and minimal reads) ---
      await runTransaction(db, async (transaction) => {
        const orderRef = doc(db, `companies/${activeCompany.id}/orders`, order.id);
        const orderSnap = await transaction.get(orderRef);

        if (!orderSnap.exists() || orderSnap.data().status !== 'pending') {
          throw new Error("La nota de pedido ya no está disponible o ya ha sido procesada.");
        }
        if (orderSnap.data().relatedInvoiceId || orderSnap.data().relatedDeliveryNoteId) {
          throw new Error("La nota de pedido ya tiene una factura o remito asociado.");
        }

        const { clientId, clientName, total, subtotal, taxAmount } = order;
        const newInvoiceRef = doc(getCollection("invoices"));
        const clientRef = doc(getCollection("clients"), clientId);

        const newInvoice: Omit<Invoice, 'id' | 'createdAt'> = {
          invoiceNumber,
          clientId,
          clientName,
          date: serverTimestamp() as Timestamp,
          status: 'pending',
          items: itemsWithTypes,
          subtotal,
          taxAmount,
          total,
          totalPaid: 0,
          pendingAmount: total,
          orderId: order.id,
        };

        // --- All writes at the end ---
        transaction.set(newInvoiceRef, { ...newInvoice, createdAt: serverTimestamp() });
        transaction.update(orderRef, { status: 'completed', relatedInvoiceId: newInvoiceRef.id });
        transaction.update(clientRef, { balance: increment(-total) });
      });

      toast({
        title: "Factura Generada Directamente",
        description: `Se creó una factura desde la nota de pedido ${order.orderNumber}.`,
      });

    } catch (e: any) {
      toast({
        title: "Error al Facturar Directamente",
        description: e.message || "No se pudo generar la factura desde la nota de pedido.",
        variant: "destructive",
      });
      throw e;
    }
  }, [activeCompany, getCollection, toast]);

  return { invoices, loading, error, addInvoice, updateInvoice, createInvoiceFromDeliveryNote, getInvoice, createInvoiceFromOrder };
}
