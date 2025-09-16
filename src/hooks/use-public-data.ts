
"use client";

import { useState, useEffect, useCallback } from 'react';
import { collection, doc, getDoc, getDocs, addDoc, serverTimestamp, query, where, orderBy, limit, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Company } from './use-company';
import type { Client } from './use-clients';
import type { Product } from './use-products';
import { Pricelist } from './use-pricelists';
import { Covenant } from './use-covenants';


const generatePublicOrderNumber = async (companyId: string): Promise<string> => {
    const ordersCollectionRef = collection(db, `companies/${companyId}/orders`);
    const q = query(ordersCollectionRef, orderBy("createdAt", "desc"), limit(1));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return "NP-001";
    }
    const lastOrder = querySnapshot.docs[0].data();
    const lastNumberStr = lastOrder.orderNumber;
    if (!lastNumberStr || !lastNumberStr.includes('-')) return "NP-001";
    
    const lastNum = parseInt(lastNumberStr.split("-")[1], 10);
    if (isNaN(lastNum)) {
        return "NP-001";
    }
    const newNum = (lastNum + 1).toString().padStart(3, "0");
    return `NP-${newNum}`;
};

interface ProductWithPrice extends Product {
  finalPrice: number;
}


export function usePublicData(companyId: string, clientId: string) {
  const [company, setCompany] = useState<Company | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [products, setProducts] = useState<ProductWithPrice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!companyId || !clientId) {
        setLoading(false);
        return;
    };

    const fetchData = async () => {
      try {
        // 1. Fetch Company, Client, and Covenant
        const companyRef = doc(db, `companies/${companyId}/info`, 'data');
        const clientRef = doc(db, `companies/${companyId}/clients`, clientId);
        
        const [companySnap, clientSnap] = await Promise.all([
          getDoc(companyRef),
          getDoc(clientRef),
        ]);

        if (!companySnap.exists()) throw new Error("Company not found");
        if (!clientSnap.exists()) throw new Error("Client not found");

        const clientData = { id: clientId, ...clientSnap.data() } as Client;
        setCompany({ id: companyId, ...companySnap.data() } as Company);
        setClient(clientData);

        let pricelist: Pricelist | null = null;
        if (clientData.covenantId) {
          const covenantRef = doc(db, `companies/${companyId}/covenants`, clientData.covenantId);
          const covenantSnap = await getDoc(covenantRef);
          if (covenantSnap.exists()) {
            const covenantData = covenantSnap.data() as Covenant;
            if (covenantData.pricelistId) {
              const pricelistRef = doc(db, `companies/${companyId}/pricelists`, covenantData.pricelistId);
              const pricelistSnap = await getDoc(pricelistRef);
              if (pricelistSnap.exists()) {
                pricelist = pricelistSnap.data() as Pricelist;
              }
            }
          }
        }
        
        // 2. Fetch Products and apply pricing logic
        const productsRef = collection(db, `companies/${companyId}/products`);
        const q = query(productsRef, where("status", "==", "active"));
        const productsSnap = await getDocs(q);
        
        const productsData = productsSnap.docs.map(docSnap => {
          const product = { id: docSnap.id, ...docSnap.data() } as Product;
          const finalPrice = pricelist?.prices?.[product.id] ?? product.price;
          return { ...product, finalPrice, price: finalPrice }; // Overwrite price for consistency
        });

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
        date: serverTimestamp() as Timestamp,
        status: "pending" as const,
        items: orderData.items,
        subtotal,
        taxAmount,
        total,
        notes: orderData.notes || "",
        origin: 'portal' as const,
        createdAt: serverTimestamp() as Timestamp,
    };

    const ordersCollectionRef = collection(db, `companies/${companyId}/orders`);
    await addDoc(ordersCollectionRef, newOrder);
  }, [companyId, clientId, client]);

  return { company, client, products, loading, createPublicOrder };
}
