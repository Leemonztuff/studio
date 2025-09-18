'use server';
/**
 * @fileOverview An AI flow to approve and apply an inventory adjustment.
 *
 * - approveInventoryAdjustment - Approves and applies the stock changes.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { doc, runTransaction, collection, query, where, getDocs, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { InventoryAdjustment, AdjustmentItem } from '@/hooks/use-inventory-adjustments';
import { increment } from 'firebase/firestore';


const ApproveAdjustmentInputSchema = z.object({
  adjustmentId: z.string().describe("The ID of the inventory adjustment document to approve."),
});
export type ApproveAdjustmentInput = z.infer<typeof ApproveAdjustmentInputSchema>;

const ApproveAdjustmentOutputSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});
export type ApproveAdjustmentOutput = z.infer<typeof ApproveAdjustmentOutputSchema>;

export async function approveInventoryAdjustment(input: ApproveAdjustmentInput): Promise<ApproveAdjustmentOutput> {
  return approveInventoryAdjustmentFlow(input);
}

const approveInventoryAdjustmentFlow = ai.defineFlow(
  {
    name: 'approveInventoryAdjustmentFlow',
    inputSchema: ApproveAdjustmentInputSchema,
    outputSchema: ApproveAdjustmentOutputSchema,
  },
  async ({ adjustmentId }) => {
    // In a real multi-tenant app, the companyId would be passed in the input or derived from the user's session claims.
    // For this prototype, we'll assume a fixed companyId for simplicity, as the server-side flow doesn't have direct user context.
    const companyId = "sYWfktCqySGzr2BMRx0G";

    if (!companyId) {
      return { success: false, message: "Could not determine company context." };
    }
    
    try {
        await runTransaction(db, async (transaction) => {
            const adjustmentRef = doc(db, `companies/${companyId}/inventory_adjustments`, adjustmentId);
            const adjustmentSnap = await transaction.get(adjustmentRef);

            if (!adjustmentSnap.exists() || adjustmentSnap.data().status !== 'pending_approval') {
                throw new Error("El ajuste no existe o ya ha sido procesado.");
            }
            
            const adjustmentData = adjustmentSnap.data() as InventoryAdjustment;

            for (const item of adjustmentData.items) {
                const itemCollection = item.itemType === 'product' ? 'products' : 'supplies';
                const itemRef = doc(db, `companies/${companyId}/${itemCollection}`, item.itemId);
                
                transaction.update(itemRef, {
                    [`stock.${adjustmentData.warehouseId}.physical`]: increment(item.variance),
                });
            }

            transaction.update(adjustmentRef, { status: 'completed' });
        });

        return { success: true, message: `Ajuste aprobado y aplicado.` };
    } catch (error: any) {
        console.error("Error approving inventory adjustment:", error);
        return { success: false, message: error.message };
    }
  }
);
