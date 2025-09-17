/**
 * @fileOverview Invoice Service
 *
 * This service centralizes the business logic for creating invoices from different sources,
 * such as Orders and Delivery Notes. It ensures all related database operations are
 * performed atomically and consistently.
 */
'use server';

import { 
    doc, 
    collection, 
    runTransaction, 
    serverTimestamp,
    query,
    orderBy,
    limit,
    getDocs,
    increment,
    Timestamp,
    getDoc
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { DeliveryNote } from '@/hooks/use-delivery-notes';
import type { Order } from '@/hooks/use-orders';
import type { Invoice } from '@/hooks/use-invoices';

const generateInvoiceNumber = async (companyId: string): Promise<string> => {
    const invoicesCollectionRef = collection(db, `companies/${companyId}/invoices`);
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

/**
 * Creates an Invoice from a Delivery Note.
 * @param companyId The ID of the company.
 * @param deliveryNote The delivery note object to invoice.
 */
export async function createInvoiceFromDeliveryNote(companyId: string, deliveryNote: DeliveryNote): Promise<void> {
    const getCollection = (name: string) => collection(db, `companies/${companyId}/${name}`);

    await runTransaction(db, async (transaction) => {
        const deliveryNoteRef = doc(db, `companies/${companyId}/delivery_notes`, deliveryNote.id);
        const deliveryNoteSnap = await transaction.get(deliveryNoteRef);
        if (!deliveryNoteSnap.exists() || deliveryNoteSnap.data().relatedInvoiceId) {
            throw new Error("El remito ya ha sido facturado.");
        }
        
        const subtotal = deliveryNote.items.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
        const taxAmount = subtotal * 0.21;
        const total = subtotal + taxAmount;

        const invoiceNumber = await generateInvoiceNumber(companyId);
        const newInvoiceRef = doc(getCollection("invoices"));
        
        const clientRef = doc(getCollection("clients"), deliveryNote.clientId);

        const itemsWithTypes = await Promise.all(deliveryNote.items.map(async item => {
            const productRef = doc(db, `companies/${companyId}/products`, item.productId);
            // This read is safe inside the transaction as it's not expected to change during this operation.
            const productSnap = await getDoc(productRef); 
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
}

/**
 * Creates an Invoice directly from an Order.
 * @param companyId The ID of the company.
 * @param order The order to invoice directly.
 */
export async function createInvoiceFromOrder(companyId: string, order: Order): Promise<void> {
    const getCollection = (name: string) => collection(db, `companies/${companyId}/${name}`);

    const invoiceNumber = await generateInvoiceNumber(companyId);
      
    const itemsWithTypes = await Promise.all(order.items.map(async item => {
        const productRef = doc(db, `companies/${companyId}/products`, item.productId);
        const productSnap = await getDoc(productRef);
        return { ...item, type: productSnap.exists() ? (productSnap.data().type as 'product' | 'service') : 'product' };
    }));

    await runTransaction(db, async (transaction) => {
        const orderRef = doc(db, `companies/${companyId}/orders`, order.id);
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

        transaction.set(newInvoiceRef, { ...newInvoice, createdAt: serverTimestamp() });
        transaction.update(orderRef, { status: 'completed', relatedInvoiceId: newInvoiceRef.id });
        transaction.update(clientRef, { balance: increment(-total) });
    });
}
