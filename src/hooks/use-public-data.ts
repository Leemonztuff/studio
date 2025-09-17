
"use client";

import { useState, useEffect, useCallback } from 'react';
import { collection, doc, getDoc, getDocs, addDoc, serverTimestamp, query, orderBy, limit, Timestamp, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Company } from './use-company';
import type { Client } from './use-clients';
import type { Product } from './use-products';
import { Pricelist } from './use-pricelists';
import { Covenant } from './use-covenants';
import { useOrderCalculator } from './use-order-calculator';
import { generateOrderNumber } from './use-orders';
import { generateProformaNumber } from './use-proformas';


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
  const [products, setProducts] = useState<Product[]>([]);
  const [covenant, setCovenant] = useState<Covenant | null>(null);
  const [pricelist, setPricelist] = useState<Pricelist | null>(null);
  const [loading, setLoading] = useState(true);
  const { calculateOrderCalculator } = useOrderCalculator();

  useEffect(() => {
    if (!companyId || !clientId) {
        setLoading(false);
        return;
    };

    const fetchData = async () => {
      try {
        setLoading(true);
        // 1. Fetch Company, Client, and Products
        const companyRef = doc(db, `companies/${companyId}/info`, 'data');
        const clientRef = doc(db, `companies/${companyId}/clients`, clientId);
        const productsRef = collection(db, `companies/${companyId}/products`);
        const q = query(productsRef, where("status", "==", "active"));
        
        const [companySnap, clientSnap, productsSnap] = await Promise.all([
          getDoc(companyRef),
          getDoc(clientRef),
          getDocs(q),
        ]);

        if (!companySnap.exists()) throw new Error("Company not found");
        if (!clientSnap.exists()) throw new Error("Client not found");

        const clientData = { id: clientId, ...clientSnap.data() } as Client;
        setCompany({ id: companyId, ...companySnap.data() } as Company);
        setClient(clientData);

        const productsData = productsSnap.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() } as Product));
        setProducts(productsData);

        // 2. Fetch Covenant and Pricelist
        if (clientData.covenantId) {
          const covenantRef = doc(db, `companies/${companyId}/covenants`, clientData.covenantId);
          const covenantSnap = await getDoc(covenantRef);
          if (covenantSnap.exists()) {
            const covenantData = {id: covenantSnap.id, ...covenantSnap.data()} as Covenant;
            setCovenant(covenantData);

            if (covenantData.pricelistId) {
              const pricelistRef = doc(db, `companies/${companyId}/pricelists`, covenantData.pricelistId);
              const pricelistSnap = await getDoc(pricelistRef);
              if (pricelistSnap.exists()) {
                setPricelist({id: pricelistSnap.id, ...pricelistSnap.data()} as Pricelist);
              }
            }
          }
        }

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
    
    const { subtotal, taxAmount, total, totalItems, totalItemsWithGift, appliedPromotions } = calculateOrderCalculator(orderData.items, covenant);

    const docType = covenant?.defaultDocumentType || 'order';

    let orderId: string;
    let orderNumber: string;

    if (docType === 'proforma') {
        orderNumber = await generateProformaNumber(companyId);
        const newProforma = {
            proformaNumber: orderNumber,
            clientId,
            clientName: client.name,
            date: serverTimestamp() as Timestamp,
            status: "pending" as const,
            items: orderData.items,
            subtotal,
            taxAmount,
            total,
            totalItems,
            totalItemsWithGift,
            appliedPromotions,
            notes: orderData.notes || "",
            origin: 'portal' as const,
            createdAt: serverTimestamp() as Timestamp,
        };
        const proformasCollectionRef = collection(db, `companies/${companyId}/proforma_invoices`);
        const docRef = await addDoc(proformasCollectionRef, newProforma);
        orderId = docRef.id;

    } else { // 'order'
        orderNumber = await generateOrderNumber(companyId);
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
            totalItems,
            totalItemsWithGift,
            appliedPromotions,
            notes: orderData.notes || "",
            origin: 'portal' as const,
            createdAt: serverTimestamp() as Timestamp,
        };
        const ordersCollectionRef = collection(db, `companies/${companyId}/orders`);
        const docRef = await addDoc(ordersCollectionRef, newOrder);
        orderId = docRef.id;
    }
    
    // Create notification
    const notificationsCollectionRef = collection(db, `companies/${companyId}/notifications`);
    await addDoc(notificationsCollectionRef, {
        title: "Nuevo Pedido Recibido",
        body: `El cliente ${client.name} ha realizado un nuevo pedido (${orderNumber}).`,
        link: `/dashboard/${docType === 'proforma' ? 'proformas' : 'orders'}?highlight=${orderId}`,
        read: false,
        createdAt: serverTimestamp(),
    });


  }, [companyId, clientId, client, covenant, calculateOrderCalculator]);

  return { company, client, products, loading, covenant, pricelist, createPublicOrder };
}
