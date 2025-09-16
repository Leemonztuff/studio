
"use client";

import { useState, useEffect, useCallback } from 'react';
import { collection, doc, getDoc, getDocs, addDoc, serverTimestamp, query, where, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Company } from './use-company';
import type { Client } from './use-clients';
import type { Product } from './use-products';

// This function is now self-contained and doesn't rely on useOrders
const generatePublicOrderNumber = async (companyId: string): Promise<string> => {
    const ordersCollectionRef = collection(db, `companies/${companyId}/orders`);
    const q = query(ordersCollectionRef, orderBy("orderNumber", "desc"), limit(1));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return "NP-001";
    }
    const lastNumber = querySnapshot.docs[0].data().orderNumber;
    const lastNum = parseInt(lastNumber.split("-")[1]);
    if (isNaN(lastNum)) {
        return "NP-001";
    }
    const newNum = (lastNum + 1).toString().padStart(3, "0");
    return `NP-${newNum}`;
};


export function usePublicData(companyId: string, clientId: string) {
  const [company, setCompany] = useState<Company | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!companyId || !clientId) {
        setLoading(false);
        return;
    };

    const fetchData = async () => {
      try {
        // Fetch company info
        const companyRef = doc(db, `companies/${companyId}/info`, 'data');
        const companySnap = await getDoc(companyRef);
        if (companySnap.exists()) {
          setCompany({ id: companyId, ...companySnap.data() } as Company);
        } else {
          throw new Error("Company not found");
        }
        
        // Fetch client info
        const clientRef = doc(db, `companies/${companyId}/clients`, clientId);
        const clientSnap = await getDoc(clientRef);
        if (clientSnap.exists()) {
          setClient({ id: clientId, ...clientSnap.data() } as Client);
        } else {
            throw new Error("Client not found");
        }

        // Fetch active products
        const productsRef = collection(db, `companies/${companyId}/products`);
        const q = query(productsRef, where("status", "==", "active"));
        const productsSnap = await getDocs(q);
        const productsData = productsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
        setProducts(productsData);

      } catch (error) {
        console.error("Error fetching public data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [companyId, clientId]);
  
  const createPublicOrder = useCallback(async (orderData: { items: { productId: string, productName: string, quantity: number, unitPrice: number }[], notes?: string }) => {
    if (!companyId || !clientId || !client) {
      throw new Error("Missing required data to create order.");
    }
    
    let subtotal = 0;
    orderData.items.forEach(item => {
        subtotal += item.quantity * item.unitPrice;
    });
    const taxAmount = subtotal * 0.21;
    const total = subtotal + taxAmount;
    
    const orderNumber = await generatePublicOrderNumber(companyId);

    const newOrder = {
        orderNumber,
        clientId,
        clientName: client.name,
        date: serverTimestamp(),
        status: "pending" as const,
        items: orderData.items,
        subtotal,
        taxAmount,
        total,
        notes: orderData.notes || "",
        origin: 'portal' as const,
        createdAt: serverTimestamp(),
    };

    const ordersCollectionRef = collection(db, `companies/${companyId}/orders`);
    await addDoc(ordersCollectionRef, newOrder);
  }, [companyId, clientId, client]);

  return { company, client, products, loading, createPublicOrder };
}
