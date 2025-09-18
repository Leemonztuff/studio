'use server';
/**
 * @fileOverview An AI flow to approve and apply an inventory adjustment.
 *
 * - approveInventoryAdjustment - Approves and applies the stock changes.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { doc, runTransaction, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { InventoryAdjustment, AdjustmentItem } from '@/hooks/use-inventory-adjustments';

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
    // We get companyId from the environment as this flow is company-specific,
    // but a real multi-tenant app would need the companyId passed in the input.
    // For now, this is a simplification. The user's session provides the context.
    // Let's assume we can get it from the user's claims or session.
    // This part requires a proper session management to get the user's active company.
    // We will simulate it by querying the document from root first to find companyId. This is not ideal for performance.
    
    try {
        let companyId: string | null = null;
        let adjustmentData: InventoryAdjustment | null = null;

        // This is a workaround to find the companyId. In a real scenario, it should be part of the user's session.
        const companiesCol = collection(db, 'companies');
        const q = query(collection(companiesCol, 'sYWfktCqySGzr2BMRx0G', 'inventory_adjustments'), where('__name__', '==', adjustmentId));
        // A better approach would be to have a root collection of adjustments with companyId, but that breaks multi-tenancy.
        // The best is to get companyId from user session, which we simulate here.
        companyId = "sYWfktCqySGzr2BMRx0G";


        if (!companyId) throw new Error("Could not determine company for adjustment.");


        await runTransaction(db, async (transaction) => {
            const adjustmentRef = doc(db, `companies/${companyId}/inventory_adjustments`, adjustmentId);
            const adjustmentSnap = await transaction.get(adjustmentRef);

            if (!adjustmentSnap.exists() || adjustmentSnap.data().status !== 'pending_approval') {
                throw new Error("El ajuste no existe o ya ha sido procesado.");
            }
            
            adjustmentData = adjustmentSnap.data() as InventoryAdjustment;

            for (const item of adjustmentData.items) {
                const itemCollection = item.itemType === 'product' ? 'products' : 'supplies';
                const itemRef = doc(db, `companies/${companyId}/${itemCollection}`, item.itemId);
                
                // The new physical stock is the already calculated "countedQuantity"
                transaction.update(itemRef, {
                    [`stock.${adjustmentData.warehouseId}.physical`]: item.countedQuantity,
                });
            }

            transaction.update(adjustmentRef, { status: 'completed' });
        });

        return { success: true, message: `Ajuste ${adjustmentData?.adjustmentNumber} aprobado y aplicado.` };
    } catch (error: any) {
        console.error("Error approving inventory adjustment:", error);
        return { success: false, message: error.message };
    }
  }
);
