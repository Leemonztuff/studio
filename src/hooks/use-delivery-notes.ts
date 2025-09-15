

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
  writeBatch,
  getDocs,
  limit,
  orderBy,
  runTransaction,
  increment,
  getDoc
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "./use-toast";
import { Order } from "./use-orders";

export interface DeliveryNote {
  id: string;
  orderId: string;
  deliveryNoteNumber: string;
  clientId: string;
  clientName: string;
  shippingAddress: string;
  carrierId?: string;
  carrierName?: string;
  carrier?: {
    name: string;
    taxId: string;
    address: string;
    phone: string;
  };
  trackingNumber?: string;
  status: "pending" | "in_transit" | "delivered" | "cancelled";
  dispatchDate?: Timestamp;
  estimatedDeliveryDate?: Timestamp;
  notes?: string;
  createdAt: Timestamp;
  relatedInvoiceId?: string;
  numberOfPackages?: number;
  items: {
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
  }[];
}

export type DeliveryNoteStatusUpdateInput = {
    status: DeliveryNote['status'];
    dispatchDate?: Date;
    estimatedDeliveryDate?: Date;
    carrierId?: string;
    trackingNumber?: string;
    notes?: string;
    numberOfPackages?: number;
};

export function useDeliveryNotes() {
  const { activeCompany } = useCompany();
  const [deliveryNotes, setDeliveryNotes] = useState<DeliveryNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { toast } = useToast();

  const getDeliveryNotesCollection = useCallback(() => {
    if (!activeCompany) throw new Error("No active company found");
    return collection(db, `companies/${activeCompany.id}/delivery_notes`);
  }, [activeCompany]);

  useEffect(() => {
    if (!activeCompany) {
      setDeliveryNotes([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const deliveryNotesCollectionRef = getDeliveryNotesCollection();
    const q = query(deliveryNotesCollectionRef, orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const notesData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        } as DeliveryNote));
        setDeliveryNotes(notesData);
        setLoading(false);
      },
      (err) => {
        console.error("Error fetching delivery notes:", err);
        setError(err);
        toast({
          title: "Error al cargar remitos",
          description: "No se pudieron obtener los datos. Inténtalo de nuevo.",
          variant: "destructive",
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [activeCompany, getDeliveryNotesCollection, toast]);

  const generateDeliveryNoteNumber = async (): Promise<string> => {
    const deliveryNotesCollectionRef = getDeliveryNotesCollection();
    const q = query(deliveryNotesCollectionRef, orderBy("deliveryNoteNumber", "desc"), limit(1));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return "0001-00000001";
    }
    const lastNumber = querySnapshot.docs[0].data().deliveryNoteNumber;
    const parts = lastNumber.split('-').map(Number);
    if (parts.length !== 2 || isNaN(parts[0]) || isNaN(parts[1])) {
        console.warn("Formato de número de remito no válido, reiniciando secuencia:", lastNumber);
        return "0001-00000001";
    };
    
    let nextNum = parts[1] + 1;
    let nextPointOfSale = parts[0];

    if (nextNum > 99999999) {
      nextNum = 1;
      nextPointOfSale += 1;
    }
    
    return `${String(nextPointOfSale).padStart(4, '0')}-${String(nextNum).padStart(8, '0')}`;
  };

  const createDeliveryNoteFromOrder = useCallback(
    async (order: Order) => {
      if (!activeCompany) throw new Error("No active company found");

      try {
        const newDeliveryNoteId = doc(collection(db, 'id_generator')).id;

        await runTransaction(db, async (transaction) => {
            const orderRef = doc(db, `companies/${activeCompany.id}/orders`, order.id);
            const orderSnap = await transaction.get(orderRef);
            if (!orderSnap.exists() || orderSnap.data().status !== 'pending') {
                throw new Error("La nota de pedido ya no está disponible para generar un remito.");
            }
            
            const clientRef = doc(db, `companies/${activeCompany.id}/clients`, order.clientId);
            const clientSnap = await transaction.get(clientRef);
            if (!clientSnap.exists()) throw new Error("Client not found");

            const deliveryNoteNumber = await generateDeliveryNoteNumber();
            const orderData = orderSnap.data();

            const newDeliveryNoteData: Omit<DeliveryNote, 'id' | 'createdAt'> = {
                orderId: order.id,
                deliveryNoteNumber,
                clientId: order.clientId,
                clientName: order.clientName,
                shippingAddress: clientSnap.data().address || "Dirección no especificada",
                status: "pending",
                notes: order.notes,
                items: orderData.items,
                numberOfPackages: 1, // Default to 1 package
            };

            const deliveryNoteRef = doc(getDeliveryNotesCollection(), newDeliveryNoteId);
            transaction.set(deliveryNoteRef, {
                ...newDeliveryNoteData,
                createdAt: serverTimestamp(),
            });
            
            transaction.update(orderRef, { status: 'completed', relatedDeliveryNoteId: newDeliveryNoteId });
        });

        toast({
            title: "¡Remito Generado!",
            description: `Se ha creado el remito para la nota de pedido.`,
        });

      } catch (error: any) {
        console.error("Error creating delivery note from order: ", error);
        toast({
          title: "Error al generar el remito",
          description: error.message || "Hubo un problema al procesar la solicitud.",
          variant: "destructive",
        });
      }
    },
    [activeCompany, getDeliveryNotesCollection, toast]
  );
  
const updateDeliveryNoteStatus = useCallback(
    async (deliveryNoteId: string, data: DeliveryNoteStatusUpdateInput) => {
        if (!activeCompany) throw new Error("No active company found");
        
        try {
            await runTransaction(db, async (transaction) => {
                const deliveryNoteRef = doc(getDeliveryNotesCollection(), deliveryNoteId);
                const deliveryNoteSnap = await transaction.get(deliveryNoteRef);
                if (!deliveryNoteSnap.exists()) throw new Error("El remito no existe.");

                const oldStatus = deliveryNoteSnap.data().status;
                const newStatus = data.status;
                
                let carrierData: DeliveryNote['carrier'] & { name: string} | undefined;
                if (data.carrierId) {
                    const carrierRef = doc(db, `companies/${activeCompany.id}/carriers`, data.carrierId);
                    const carrierSnap = await transaction.get(carrierRef);
                    if (carrierSnap.exists()) {
                        const { name, taxId, address, phone } = carrierSnap.data();
                        carrierData = {
                          name: name || '',
                          taxId: taxId || '',
                          address: address || '',
                          phone: phone || ''
                        };
                    } else {
                       console.warn("Carrier not found, but proceeding.");
                    }
                }
                
                const productRefsAndQuantities: {productRef: any, quantity: number}[] = [];
                if (newStatus === 'in_transit' && oldStatus !== 'in_transit') {
                    const orderRef = doc(db, `companies/${activeCompany.id}/orders`, deliveryNoteSnap.data().orderId);
                    const orderSnap = await transaction.get(orderRef);
                    if (!orderSnap.exists()) throw new Error("La nota de pedido asociada no fue encontrada.");
                    
                    const orderItems = orderSnap.data().items as { productId: string, quantity: number, type: string }[];
                    
                    for (const item of orderItems) {
                        const productRef = doc(db, `companies/${activeCompany.id}/products`, item.productId);
                        const productSnap = await transaction.get(productRef);
                        if (productSnap.exists() && productSnap.data().stockTracking) {
                            productRefsAndQuantities.push({ productRef, quantity: item.quantity });
                        }
                    }
                }

                const updateData: any = {
                    ...data,
                    ...(carrierData && { carrier: carrierData, carrierName: carrierData.name }),
                    ...(data.dispatchDate && { dispatchDate: Timestamp.fromDate(data.dispatchDate) }),
                    ...(data.estimatedDeliveryDate && { estimatedDeliveryDate: Timestamp.fromDate(data.estimatedDeliveryDate) }),
                    updatedAt: serverTimestamp(),
                };
                
                transaction.update(deliveryNoteRef, updateData);

                for (const { productRef, quantity } of productRefsAndQuantities) {
                    transaction.update(productRef, { stock: increment(-quantity) });
                }
            });
            
            toast({
                title: "¡Éxito!",
                description: "El estado del remito se ha actualizado correctamente.",
            });
        } catch (error: any) {
             console.error("Error updating delivery note status: ", error);
            toast({
                title: "Error al actualizar",
                description: error.message || "Hubo un problema al modificar el estado del remito.",
                variant: "destructive",
            });
            throw error;
        }
    },
    [getDeliveryNotesCollection, toast, activeCompany]
  );
  
  const getDeliveryNote = useCallback(async (deliveryNoteId: string): Promise<DeliveryNote | null> => {
    if (!activeCompany) return null;
    try {
        const deliveryNoteRef = doc(db, `companies/${activeCompany.id}/delivery_notes`, deliveryNoteId);
        const docSnap = await getDoc(deliveryNoteRef);
        if (docSnap.exists()) {
            return { id: docSnap.id, ...docSnap.data() } as DeliveryNote;
        }
        return null;
    } catch (error) {
        console.error("Error getting delivery note:", error);
        return null;
    }
  }, [activeCompany]);

  return { deliveryNotes, loading, error, createDeliveryNoteFromOrder, updateDeliveryNoteStatus, getDeliveryNote };
}
