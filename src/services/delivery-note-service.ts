/**
 * @fileOverview Delivery Note Service
 *
 * This service centralizes the business logic for updating delivery notes,
 * ensuring all related database operations (like stock dispatch) are
 * performed atomically and safely on the server.
 */
'use server';

import { doc, runTransaction, Timestamp, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { dispatchStock } from './inventory-service';
import type { DeliveryNote, DeliveryNoteStatusUpdateInput } from '@/hooks/use-delivery-notes';

/**
 * Updates the status and details of a Delivery Note and triggers stock dispatch if necessary.
 * This function is designed to be called from a client component, but performs all critical
 * database operations securely on the server within a transaction.
 *
 * @param companyId The ID of the company.
 * @param deliveryNoteId The ID of the delivery note to update.
 * @param data The new data for the delivery note, from the form.
 */
export async function updateDeliveryNoteStatus(
  companyId: string,
  deliveryNoteId: string,
  data: DeliveryNoteStatusUpdateInput
): Promise<void> {

    await runTransaction(db, async (transaction) => {
        const deliveryNoteRef = doc(db, `companies/${companyId}/delivery_notes`, deliveryNoteId);
        const deliveryNoteSnap = await transaction.get(deliveryNoteRef);
        if (!deliveryNoteSnap.exists()) {
            throw new Error("El remito no existe.");
        }
        
        const deliveryNoteData = deliveryNoteSnap.data() as DeliveryNote;
        const oldStatus = deliveryNoteData.status;
        const newStatus = data.status;

        // 1. Fetch carrier details if provided, inside the transaction
        let carrierData;
        if (data.carrierId) {
            const carrierRef = doc(db, `companies/${companyId}/carriers`, data.carrierId);
            const carrierSnap = await transaction.get(carrierRef);
            if (carrierSnap.exists()) {
                const { name, taxId, address, phone } = carrierSnap.data();
                carrierData = {
                    name: name || '',
                    taxId: taxId || '',
                    address: address || '',
                    phone: phone || ''
                };
            }
        }
        
        // 2. Dispatch stock if status changes to 'in_transit'
        if (newStatus === 'in_transit' && oldStatus !== 'in_transit') {
            const warehouseId = deliveryNoteData.warehouseId;
            if (!warehouseId) {
                throw new Error("No se especificó un almacén de origen para este remito. No se puede descontar el stock.");
            }
            await dispatchStock(transaction, companyId, deliveryNoteData.items, warehouseId);
        }

        // 3. Prepare the final update object for the delivery note
        const updateData: any = {
            ...data,
            ...(carrierData && { carrier: carrierData, carrierName: carrierData.name }),
            ...(data.dispatchDate && { dispatchDate: Timestamp.fromDate(data.dispatchDate) }),
            ...(data.estimatedDeliveryDate && { estimatedDeliveryDate: Timestamp.fromDate(data.estimatedDeliveryDate) }),
            updatedAt: serverTimestamp(),
        };

        // Ensure we don't pass undefined, which Firestore can't serialize
        Object.keys(updateData).forEach(key => updateData[key] === undefined && delete updateData[key]);
        
        // 4. Update the delivery note
        transaction.update(deliveryNoteRef, updateData);
    });
}
