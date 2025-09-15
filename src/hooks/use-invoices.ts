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
  writeBatch,
  WriteBatch,
  Transaction,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";
import type { DeliveryNote } from "./use-delivery-notes";
import { Proforma, ProformaFormValues } from "./use-proformas";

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
  proformaId?: string;
  deliveryNoteId?: string;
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
  isProforma: boolean; // Field for the switch
};

export type InvoiceUpdateInput = Partial<Omit<InvoiceFormValues, 'isProforma'>>;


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

  const getProformasCollection = useCallback(() => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/proforma_invoices`);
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

        if (invoiceData.isProforma) {
            const proformasCollectionRef = getProformasCollection();
            const newProformaRef = doc(proformasCollectionRef);
            const newProforma: Omit<Proforma, 'id' | 'relatedDeliveryNoteId'> = {
                clientId: invoiceData.clientId,
                clientName,
                date: Timestamp.fromDate(invoiceData.date),
                status: "completed", // Proformas from here are considered final for internal tracking
                items,
                subtotal,
                taxAmount,
                total,
            };
            batch.set(newProformaRef, newProforma);
            toast({
              title: "¡Éxito!",
              description: "La factura proforma se ha creado correctamente.",
            });
        } else {
            const invoicesCollectionRef = getInvoicesCollection();
            const newInvoiceRef = doc(invoicesCollectionRef);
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
            
            batch.set(newInvoiceRef, newInvoice);

            if (invoiceData.status === 'paid') {
               updateClientTotalSpent(batch, invoiceData.clientId, total, 'add');
            }
            toast({
              title: "¡Éxito!",
              description: "La factura se ha creado correctamente.",
            });
        }

        await batch.commit();

      } catch (error) {
        console.error("Error adding document: ", error);
        toast({
          title: "Error al crear el documento",
          description: "Hubo un problema al guardar los datos.",
          variant: "destructive",
        });
        throw error;
      }
    },
    [getInvoicesCollection, getProformasCollection, toast, activeCompany]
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

            const updatedData:any = {
                ...invoiceData,
                items,
                subtotal,
                taxAmount,
                total,
                clientName,
                date: invoiceData.date ? Timestamp.fromDate(invoiceData.date) : oldData.date,
                updatedAt: serverTimestamp(),
            };
            
            delete updatedData.id;

            transaction.update(invoiceRef, updatedData);
            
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
    [getInvoicesCollection, toast, activeCompany]
  );

  const deleteInvoice = useCallback(
    async (invoiceId: string) => {
      if (!activeCompany) throw new Error("No active company found");
      const invoiceRef = doc(getInvoicesCollection(), invoiceId);
      const batch = writeBatch(db);

      try {
        const invoiceSnap = await getDoc(invoiceRef);
        if (!invoiceSnap.exists()) throw new Error("Factura no encontrada.");
        
        const invoice = invoiceSnap.data() as Invoice;
        if(invoice.status === 'paid') {
            updateClientTotalSpent(batch, invoice.clientId, invoice.total, 'subtract');
        }

        batch.delete(invoiceRef);
        await batch.commit();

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
    [getInvoicesCollection, toast, activeCompany]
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

            const proformaRef = doc(db, `companies/${activeCompany.id}/proforma_invoices`, deliveryNote.proformaId);
            const proformaSnap = await transaction.get(proformaRef);
            if (!proformaSnap.exists()) throw new Error("La factura proforma original no fue encontrada.");
            
            const proformaData = proformaSnap.data();
            const invoiceNumber = await generateInvoiceNumber();
            const newInvoiceRef = doc(getInvoicesCollection());

            const itemsWithTypes = await Promise.all(proformaData.items.map(async (item: any) => {
                const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
                const productSnap = await transaction.get(productRef);
                return { ...item, type: productSnap.data()?.type || 'product' };
            }));

            const newInvoice: Omit<Invoice, 'id'> = {
                invoiceNumber,
                clientId: proformaData.clientId,
                clientName: proformaData.clientName,
                date: serverTimestamp() as Timestamp,
                status: "pending",
                items: itemsWithTypes,
                subtotal: proformaData.subtotal,
                taxAmount: proformaData.taxAmount,
                total: proformaData.total,
                proformaId: deliveryNote.proformaId,
                deliveryNoteId: deliveryNote.id,
            };

            transaction.set(newInvoiceRef, newInvoice);
            transaction.update(deliveryNoteRef, { relatedInvoiceId: newInvoiceRef.id });
        });

        toast({
          title: "¡Factura Generada!",
          description: `Se creó una nueva factura desde el remito ${deliveryNote.deliveryNoteNumber}.`,
        });

    } catch(error: any) {
        console.error("Error creating invoice from delivery note: ", error);
        toast({
          title: "Error al facturar",
          description: error.message || "Hubo un problema al generar la factura.",
          variant: "destructive",
        });
        throw error;
    }
  }, [activeCompany, getInvoicesCollection, toast]);

  return { invoices, loading, error, addInvoice, updateInvoice, deleteInvoice, createInvoiceFromDeliveryNote };
}
