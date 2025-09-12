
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
  runTransaction,
  getDoc,
  WriteBatch,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";
import { Client } from "./use-clients";
import { Product } from "./use-products";

export type QuoteStatus = "draft" | "sent" | "accepted" | "rejected";

export interface QuoteItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface QuoteItemInput extends Omit<QuoteItem, 'productName' | 'unitPrice'> {}

export interface Quote {
  id: string;
  quoteNumber: string;
  clientId: string;
  clientName: string;
  date: Timestamp;
  validUntil: Timestamp;
  status: QuoteStatus;
  items: QuoteItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  notes?: string;
  relatedSaleId?: string;
  createdAt: Timestamp;
}

export type QuoteInput = {
    clientId: string;
    date: Date;
    validUntil: Date;
    status: QuoteStatus;
    items: { productId: string; quantity: number }[];
    notes?: string;
    saleId?: string;
}
export type QuoteUpdateInput = Partial<QuoteInput>;

const getClientDetails = async (companyId: string, clientId: string): Promise<Client & { id: string } | null> => {
    const clientDocRef = doc(db, `companies/${companyId}/clients`, clientId);
    const clientDoc = await getDoc(clientDocRef);
    return clientDoc.exists() ? { id: clientDoc.id, ...clientDoc.data() } as Client & { id: string } : null;
}

const getProductDetails = async (companyId: string, productId: string): Promise<Product & { id: string } | null> => {
    const productDocRef = doc(db, `companies/${companyId}/products`, productId);
    const productDoc = await getDoc(productDocRef);
    return productDoc.exists() ? { id: productDoc.id, ...productDoc.data() } as Product & { id: string } : null;
}

export function useQuotes() {
  const { activeCompany } = useCompany();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

   const getQuotesCollection = useCallback(() => {
    if (!activeCompany) {
      toast({
        title: "Error",
        description: "No se ha podido identificar la empresa.",
        variant: "destructive",
      });
      throw new Error("No company ID available");
    }
    return collection(db, `companies/${activeCompany.id}/quotes`);
  }, [activeCompany, toast]);

  useEffect(() => {
    if (!activeCompany) {
      setQuotes([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const quotesCollectionRef = getQuotesCollection();
    const q = query(quotesCollectionRef, orderBy("date", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const quotesData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        } as Quote));
        setQuotes(quotesData);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching quotes:", error);
        toast({
          title: "Error al cargar presupuestos",
          description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
          variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCompany, toast, getQuotesCollection]);
  
  const processAndValidateQuoteData = async (companyId: string, quoteData: QuoteInput | QuoteUpdateInput) => {
      const clientDetails = quoteData.clientId ? await getClientDetails(companyId, quoteData.clientId) : null;
      if (quoteData.clientId && !clientDetails) throw new Error("Client not found");

      let subtotal = 0;
      const processedItems: QuoteItem[] = await Promise.all(
          (quoteData.items || []).map(async (item) => {
              const productDetails = await getProductDetails(companyId, item.productId);
              if (!productDetails) throw new Error(`Product ${item.productId} not found`);
              subtotal += item.quantity * productDetails.price;
              return {
                  productId: item.productId,
                  quantity: item.quantity,
                  productName: productDetails.name,
                  unitPrice: productDetails.price,
              };
          })
      );
      
      const taxAmount = subtotal * 0.21;
      const total = subtotal + taxAmount;

      const finalData: Partial<Quote> & {clientName?: string} = {
          ...quoteData,
          items: processedItems.length > 0 ? processedItems : undefined,
          subtotal: processedItems.length > 0 ? subtotal : undefined,
          taxAmount: processedItems.length > 0 ? taxAmount : undefined,
          total: processedItems.length > 0 ? total : undefined,
      };

      if (clientDetails) {
          finalData.clientName = clientDetails.name;
      }
       if (quoteData.date) {
        (finalData as any).date = Timestamp.fromDate(quoteData.date);
      }
      if (quoteData.validUntil) {
        (finalData as any).validUntil = Timestamp.fromDate(quoteData.validUntil);
      }

      return finalData;
  }

  const addQuote = useCallback(async (quoteData: QuoteInput) => {
    if (!activeCompany) return;

    try {
        await runTransaction(db, async (transaction) => {
            const companyConfigRef = doc(db, `companies/${activeCompany.id}/info`, 'config');
            const companyConfigSnap = await transaction.get(companyConfigRef);
            const nextQuoteNumber = (companyConfigSnap.data()?.lastQuoteNumber || 0) + 1;
            
            const processedData = await processAndValidateQuoteData(activeCompany.id, quoteData) as Omit<Quote, 'id' | 'createdAt' | 'quoteNumber'>;

            const newQuoteRef = doc(getQuotesCollection());
            transaction.set(newQuoteRef, {
                ...processedData,
                quoteNumber: `PRE-${String(nextQuoteNumber).padStart(3, '0')}`,
                createdAt: serverTimestamp(),
            });

            transaction.set(companyConfigRef, { lastQuoteNumber: nextQuoteNumber }, { merge: true });
        });

        toast({
          title: "¡Éxito!",
          description: "El presupuesto se ha creado correctamente.",
        });
      } catch (error) {
        console.error("Error adding quote: ", error);
        toast({
          title: "Error al crear presupuesto",
          description: "Hubo un problema al guardar el presupuesto.",
          variant: "destructive",
        });
      }
  }, [activeCompany, getQuotesCollection, toast]);

  const updateQuote = useCallback(async (quoteId: string, quoteData: QuoteUpdateInput) => {
    if (!activeCompany) return;
    try {
        const quotesCollectionRef = getQuotesCollection();
        const quoteRef = doc(quotesCollectionRef, quoteId);
        
        const processedData = await processAndValidateQuoteData(activeCompany.id, quoteData);

        await updateDoc(quoteRef, {
            ...processedData,
            updatedAt: serverTimestamp()
        });
        toast({
          title: "¡Éxito!",
          description: "El presupuesto se ha actualizado correctamente.",
        });
    } catch (error) {
        console.error("Error updating quote: ", error);
        toast({
          title: "Error al actualizar",
          description: "Hubo un problema al modificar el presupuesto.",
          variant: "destructive",
        });
    }
  }, [activeCompany, getQuotesCollection, toast]);


  const deleteQuote = useCallback(async (quoteId: string) => {
     try {
        const quoteRef = doc(getQuotesCollection(), quoteId);
        await deleteDoc(quoteRef);
        toast({
          title: "Presupuesto Eliminado",
          description: "El presupuesto ha sido eliminado correctamente.",
        });
      } catch (error) {
        console.error("Error deleting quote: ", error);
        toast({
          title: "Error al eliminar",
          description: "Hubo un problema al eliminar el presupuesto.",
          variant: "destructive",
        });
      }
  }, [getQuotesCollection, toast]);

  const getQuote = useCallback(async (quoteId: string): Promise<Quote | null> => {
    if (!activeCompany) return null;
    try {
      const quoteRef = doc(getQuotesCollection(), quoteId);
      const quoteSnap = await getDoc(quoteRef);
      if (quoteSnap.exists()) {
        return { id: quoteSnap.id, ...quoteSnap.data() } as Quote;
      }
      return null;
    } catch (error) {
      console.error("Error fetching quote: ", error);
      toast({
        title: "Error al obtener presupuesto",
        description: "No se pudo cargar el presupuesto seleccionado.",
        variant: "destructive",
      });
      return null;
    }
  }, [activeCompany, getQuotesCollection, toast]);

  return { quotes, loading, addQuote, updateQuote, deleteQuote, getQuote };
}
