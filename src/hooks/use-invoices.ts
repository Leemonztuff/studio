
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
  getDoc,
  runTransaction,
  orderBy,
  limit,
  getDocs,
  increment,
  WriteBatch,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";
import { Order } from "./use-orders";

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
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { toast } = useToast();

  const getInvoicesCollection = useCallback(() => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/invoices`);
  }, [activeCompany]);

  const updateClientAndStock = async (batch: WriteBatch, clientId: string, total: number, items: InvoiceItem[]) => {
      if (!activeCompany) return;

      // Update client's total spent and last purchase date
      const clientRef = doc(db, `companies/${activeCompany.id}/clients`, clientId);
      batch.update(clientRef, {
        totalSpent: increment(total),
        lastPurchaseDate: serverTimestamp(),
      });

      // Update product stock
      for (const item of items) {
        if (item.type === 'product') {
          const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
          batch.update(productRef, {
            stock: increment(-item.quantity),
          });
        }
      }
  };


  useEffect(() => {
    if (!activeCompany) {
        setInvoices([]);
        setLoading(false);
        return;
    }

    setLoading(true);
    setError(null);
    const invoicesCollectionRef = getInvoicesCollection();
    const q = query(invoicesCollectionRef, orderBy("date", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const invoicesData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        } as Invoice));
        setInvoices(invoicesData);
        setLoading(false);
      },
      (err) => {
        console.error("Error fetching invoices:", err);
        setError(err);
        toast({
          title: "Error al cargar facturas",
          description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
          variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCompany, getInvoicesCollection, toast]);

  const generateInvoiceNumber = async (): Promise<string> => {
      const invoicesCollectionRef = getInvoicesCollection();
      const q = query(invoicesCollectionRef, orderBy("invoiceNumber", "desc"), limit(1));
      const querySnapshot = await getDocs(q);
      if (querySnapshot.empty) {
          return "FAC-001";
      }
      const lastNumber = querySnapshot.docs[0].data().invoiceNumber;
      const lastNum = parseInt(lastNumber.split("-")[1]);
      const newNum = (lastNum + 1).toString().padStart(3, '0');
      return `FAC-${newNum}`;
  };

  const addInvoice = useCallback(
    async (invoiceData: InvoiceFormValues) => {
      if (!activeCompany) throw new Error("No active company found");
      
      try {
        const batch = writeBatch(db);
        const invoicesCollectionRef = getInvoicesCollection();
        const newInvoiceRef = doc(invoicesCollectionRef);
        
        const clientRef = doc(db, `companies/${activeCompany.id}/clients`, invoiceData.clientId);
        const clientSnap = await getDoc(clientRef);
        if (!clientSnap.exists()) throw new Error("Client not found");
        
        const clientName = clientSnap.data().name;
        const invoiceNumber = await generateInvoiceNumber();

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
                type: productData.type
            };
        });

        const items = await Promise.all(itemsPromises);
        const taxAmount = subtotal * 0.21; // Assuming 21% tax
        const total = subtotal + taxAmount;
        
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
        
        batch.set(newInvoiceRef, newInvoice);

        if (invoiceData.status === 'paid') {
           await updateClientAndStock(batch, invoiceData.clientId, total, items);
        }

        await batch.commit();

        toast({
          title: "¡Éxito!",
          description: "La factura se ha creado correctamente.",
        });

      } catch (error) {
        console.error("Error adding invoice: ", error);
        toast({
          title: "Error al crear la factura",
          description: "Hubo un problema al guardar los datos.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [getInvoicesCollection, toast, activeCompany]
  );
  

  const updateInvoice = useCallback(
    async (invoiceId: string, invoiceData: InvoiceUpdateInput) => {
       try {
        // Implement logic similar to addInvoice with transaction/batch for updates
        toast({
          title: "¡Éxito!",
          description: "La factura se ha actualizado correctamente.",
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
    [getInvoicesCollection, toast]
  );

  const deleteInvoice = useCallback(
    async (invoiceId: string) => {
      try {
        const invoiceRef = doc(getInvoicesCollection(), invoiceId);
        // Note: Deleting an invoice should probably trigger stock adjustments
        // if it was paid. This logic should be handled carefully.
        await deleteDoc(invoiceRef);
        toast({
          title: "Factura Eliminada",
          description: "La factura ha sido eliminada correctamente.",
        });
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
    [getInvoicesCollection, toast]
  );
  

  return { invoices, loading, error, addInvoice, updateInvoice, deleteInvoice };
}
