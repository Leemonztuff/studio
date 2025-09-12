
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
  orderBy
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";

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
  date: Date;
  validUntil: Date;
  status: QuoteStatus;
  items: QuoteItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  notes?: string;
  relatedSaleId?: string;
  createdAt: Date;
}

export type QuoteInput = Omit<Quote, "id" | "createdAt" | "quoteNumber" | "clientName" | "subtotal" | "taxAmount" | "total"> & { items: QuoteItemInput[] };
export type QuoteUpdateInput = Partial<QuoteInput>;

const demoQuotes: Quote[] = [
    {
        id: 'quote-1',
        quoteNumber: 'PRE-001',
        clientId: 'client-1',
        clientName: 'Cliente de Demostración',
        date: new Date(),
        validUntil: new Date(new Date().setDate(new Date().getDate() + 15)),
        status: 'sent',
        items: [{ productId: 'prod-1', productName: 'Producto Demo', quantity: 2, unitPrice: 100 }],
        subtotal: 200,
        taxAmount: 42,
        total: 242,
        createdAt: new Date(),
    },
    {
        id: 'quote-2',
        quoteNumber: 'PRE-002',
        clientId: 'client-2',
        clientName: 'Otro Cliente',
        date: new Date(),
        validUntil: new Date(new Date().setDate(new Date().getDate() + 30)),
        status: 'draft',
        items: [{ productId: 'prod-2', productName: 'Servicio Demo', quantity: 1, unitPrice: 500 }],
        subtotal: 500,
        taxAmount: 105,
        total: 605,
        createdAt: new Date(),
    }
];


export function useQuotes() {
  const { activeCompany } = useCompany();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    // Replace with Firestore logic
    if (!activeCompany) {
      setQuotes([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    // Simulate fetching data
    setTimeout(() => {
      setQuotes(demoQuotes);
      setLoading(false);
    }, 1000);
  }, [activeCompany]);

  const addQuote = useCallback(async (quoteData: QuoteInput) => {
    // Add Firestore logic here
    console.log("Adding quote", quoteData);
    toast({ title: "Presupuesto añadido (simulación)" });
  }, []);

  const updateQuote = useCallback(async (quoteId: string, quoteData: QuoteUpdateInput) => {
    // Add Firestore logic here
    console.log("Updating quote", quoteId, quoteData);
    toast({ title: "Presupuesto actualizado (simulación)" });
  }, []);

  const deleteQuote = useCallback(async (quoteId: string) => {
    // Add Firestore logic here
    console.log("Deleting quote", quoteId);
    toast({ title: "Presupuesto eliminado (simulación)" });
  }, []);

  return { quotes, loading, addQuote, updateQuote, deleteQuote };
}
