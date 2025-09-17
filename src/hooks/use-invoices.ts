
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
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";
import type { DeliveryNote } from "./use-delivery-notes";
import { useCollection } from "./use-collection";
import { Order } from "./use-orders";
import { Proforma } from "./use-proformas";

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
  status: "pending" | "paid" | "cancelled";
  items: InvoiceItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  paymentMethod?: "cash" | "credit_card" | "bank_transfer" | "other";
  orderId?: string;
  deliveryNoteId?: string;
  notes?: string;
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
    addItem,
    updateItem,
    deleteItem,
  } = useCollection<Invoice>("invoices");
  const { toast } = useToast();

  const getInvoicesCollection = useCallback(() => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/invoices`);
  }, [activeCompany]);

  const updateClientTotalSpent = (
    transactionOrBatch: WriteBatch | Transaction,
    clientId: string,
    total: number,
    operation: 'add' | 'subtract'
  ) => {
    if (!activeCompany) return;
    const clientRef = doc(db, `companies/${activeCompany.id}/clients`, clientId);
    const amount = operation === 'add' ? total : -total;

    transactionOrBatch.update(clientRef, {
      totalSpent: increment(amount),
      lastPurchaseDate: serverTimestamp(),
    });
  };

  const generateInvoiceNumber = async (): Promise<string> => {
    const invoicesCollectionRef = getInvoicesCollection();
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

      const batch = writeBatch(db);

      try {
        const clientRef = doc(db, `companies/${activeCompany.id}/clients`, invoiceData.clientId);
        const clientSnap = await getDoc(clientRef);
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
        const taxAmount = subtotal * 0.21; // Assuming 21% tax
        const total = subtotal + taxAmount;

        const invoiceNumber = await generateInvoiceNumber();
        const newInvoice: Omit<Invoice, 'id'> = {
          invoiceNumber,
          clientId: invoiceData.clientId,
          clientName,
          date: Timestamp.fromDate(invoiceData.date),
          status: invoiceData.status,
          paymentMethod: invoiceData.paymentMethod,
          items,
          subtotal,
          taxAmount,
          total,
        };

        if (invoiceData.status === 'paid') {
          updateClientTotalSpent(batch, invoiceData.clientId, total, 'add');
        }

        await addItem(newInvoice as any);
        await batch.commit();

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
    [addItem, activeCompany, toast]
  );

  const updateInvoice = useCallback(
    async (invoiceId: string, invoiceData: InvoiceUpdateInput) => {
      if (!activeCompany) throw new Error("No active company found");
      const invoiceRef = doc(getInvoicesCollection(), invoiceId);

      try {
        await runTransaction(db, async (transaction) => {
          const invoiceSnap = await transaction.get(invoiceRef);
          if (!invoiceSnap.exists()) throw new Error("Factura no encontrada.");

          const oldData = invoiceSnap.data() as Invoice;
          const wasPaid = oldData.status === 'paid';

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

          const clientChanged = invoiceData.clientId && invoiceData.clientId !== oldData.clientId;
          const clientName = clientChanged ? (await getDoc(doc(db, `companies/${activeCompany.id}/clients`, invoiceData.clientId!))).data()?.name : oldData.clientName;

          const updatedData: any = {
            ...invoiceData,
            items,
            subtotal,
            taxAmount,
            total,
            clientName,
            date: invoiceData.date ? Timestamp.fromDate(invoiceData.date) : oldData.date,
          };

          delete updatedData.id;

          await updateItem(invoiceId, updatedData);

          const isNowPaid = invoiceData.status === 'paid';
          const clientToUpdate = updatedData.clientId || oldData.clientId;
          const oldClient = oldData.clientId;

          if (wasPaid && !isNowPaid) {
            updateClientTotalSpent(transaction, oldClient, oldData.total, 'subtract');
          } else if (!wasPaid && isNowPaid) {
            updateClientTotalSpent(transaction, clientToUpdate, total, 'add');
          } else if (wasPaid && isNowPaid && (clientChanged || total !== oldData.total)) {
            if (clientChanged) {
              updateClientTotalSpent(transaction, oldClient, -oldData.total, 'add');
              updateClientTotalSpent(transaction, clientToUpdate, total, 'add');
            } else {
              updateClientTotalSpent(transaction, clientToUpdate, total - oldData.total, 'add');
            }
          }
        });

      } catch (error) {
        console.error("Error updating invoice: ", error);
        toast({
          title: "Error al actualizar",
          description: "Hubo un problema al modificar la factura.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [updateItem, getInvoicesCollection, toast, activeCompany]
  );

  const deleteInvoice = useCallback(
    async (invoiceId: string) => {
      if (!activeCompany) throw new Error("No active company found");
      const batch = writeBatch(db);

      try {
        const invoiceRef = doc(getInvoicesCollection(), invoiceId);
        const invoiceSnap = await getDoc(invoiceRef);
        if (!invoiceSnap.exists()) throw new Error("Factura no encontrada.");

        const invoice = invoiceSnap.data() as Invoice;
        if (invoice.status === 'paid') {
          updateClientTotalSpent(batch, invoice.clientId, invoice.total, 'subtract');
        }

        await deleteItem(invoiceId);
        await batch.commit();

      } catch (error) {
        console.error("Error deleting invoice: ", error);
        toast({
          title: "Error al eliminar",
          description: "Hubo un problema al eliminar la factura.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [deleteItem, getInvoicesCollection, toast, activeCompany]
  );

  const createInvoiceFromDeliveryNote = useCallback(async (deliveryNote: DeliveryNote) => {
    if (!activeCompany) throw new Error("No active company found");

    try {
      await runTransaction(db, async (transaction) => {
        const deliveryNoteRef = doc(db, `companies/${activeCompany.id}/delivery_notes`, deliveryNote.id);
        const deliveryNoteSnap = await transaction.get(deliveryNoteRef);
        if (!deliveryNoteSnap.exists() || deliveryNoteSnap.data().relatedInvoiceId) {
          throw new Error("Este remito ya fue facturado o no existe.");
        }

        const orderRef = doc(db, `companies/${activeCompany.id}/orders`, deliveryNote.orderId);
        const orderSnap = await transaction.get(orderRef);
        if (!orderSnap.exists()) throw new Error("La nota de pedido original no fue encontrada.");
        
        const orderData = orderSnap.data() as Order;
        
        let totalPaidInAdvance = 0;
        if (orderData.proformaIds && orderData.proformaIds.length > 0) {
            const proformaPromises = orderData.proformaIds.map(id => 
                transaction.get(doc(db, `companies/${activeCompany.id}/proforma_invoices`, id))
            );
            const proformaSnaps = await Promise.all(proformaPromises);
            totalPaidInAdvance = proformaSnaps.reduce((acc, snap) => {
                if (snap.exists()) {
                    const proforma = snap.data() as Proforma;
                    return acc + (proforma.isAdvance ? proforma.total : 0);
                }
                return acc;
            }, 0);
        }

        const remainingTotal = orderData.total - totalPaidInAdvance;
        if (remainingTotal <= 0.01) { // Use a small threshold for floating point comparison
            // If fully paid, just mark as completed, don't throw error.
            transaction.update(deliveryNoteRef, { status: 'delivered' });
            toast({
                title: "Pedido Completo",
                description: "El pedido ya ha sido pagado en su totalidad.",
            });
            return;
        }

        const taxRate = orderData.subtotal > 0 ? orderData.taxAmount / orderData.subtotal : 0;
        const remainingSubtotal = remainingTotal / (1 + taxRate);
        const remainingTax = remainingTotal - remainingSubtotal;

        const invoiceNumber = await generateInvoiceNumber();
        const newInvoiceRef = doc(getInvoicesCollection());

        const itemsWithTypes = await Promise.all((orderData.items || []).map(async (item: any) => {
          const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
          const productSnap = await transaction.get(productRef);
          return { ...item, type: productSnap.data()?.type || 'product' };
        }));

        const newInvoice: Omit<Invoice, 'id'> = {
          invoiceNumber,
          clientId: orderData.clientId,
          clientName: orderData.clientName,
          date: serverTimestamp() as Timestamp,
          status: "pending",
          items: itemsWithTypes, // Full items for record, but totals are for the remainder
          subtotal: remainingSubtotal,
          taxAmount: remainingTax,
          total: remainingTotal,
          orderId: deliveryNote.orderId,
          deliveryNoteId: deliveryNote.id,
          notes: `Saldo pendiente del pedido ${orderData.orderNumber}. Total original: $${orderData.total.toFixed(2)}. Anticipos: $${totalPaidInAdvance.toFixed(2)}.`,
        };

        transaction.set(newInvoiceRef, newInvoice);
        transaction.update(deliveryNoteRef, { relatedInvoiceId: newInvoiceRef.id });
      });

      toast({
        title: "¡Factura de Saldo Generada!",
        description: `Se creó una factura por el saldo pendiente del remito ${deliveryNote.deliveryNoteNumber}.`,
      });

    } catch (error: any) {
      console.error("Error creating invoice from delivery note: ", error);
      toast({
        title: "Error al facturar",
        description: error.message || "Hubo un problema al generar la factura.",
        variant: "destructive",
      });
      throw error;
    }
  }, [activeCompany, getInvoicesCollection, toast]);

  const getInvoice = useCallback(async (invoiceId: string): Promise<Invoice | null> => {
    if (!activeCompany) return null;
    try {
      const invoiceRef = doc(db, `companies/${activeCompany.id}/invoices`, invoiceId);
      const docSnap = await getDoc(invoiceRef);
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as Invoice;
      }
      return null;
    } catch (error) {
      console.error("Error getting invoice:", error);
      return null;
    }
  }, [activeCompany]);

  return { invoices, loading, addInvoice, updateInvoice, deleteInvoice, createInvoiceFromDeliveryNote, getInvoice };
}
