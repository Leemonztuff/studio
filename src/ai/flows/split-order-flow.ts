'use server';
/**
 * @fileOverview An AI flow to split order items between a proforma and a delivery note.
 *
 * - splitOrder - A function that splits order items based on a natural language prompt.
 * - SplitOrderInput - The input type for the splitOrder function.
 * - SplitOrderOutput - The return type for the splitOrder function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const OrderItemSchema = z.object({
  productId: z.string(),
  productName: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
});

const SplitOrderItemSchema = z.object({
  productId: z.string(),
  quantity: z.number(),
});

export const SplitOrderInputSchema = z.object({
  items: z.array(OrderItemSchema).describe("The full list of items in the original order."),
  prompt: z.string().describe("The user's natural language instruction on how to split the items. For example: 'Split 60/40 for proforma', 'Put the most expensive item on the proforma, the rest on the remito', '50/50'"),
});
export type SplitOrderInput = z.infer<typeof SplitOrderInputSchema>;

export const SplitOrderOutputSchema = z.object({
  proformaItems: z.array(SplitOrderItemSchema).describe("The list of items to be included in the Proforma invoice. This is typically for items paid upfront."),
  remitoItems: z.array(SplitOrderItemSchema).describe("The list of items to be included in the Remito (delivery note). This is for items to be invoiced later."),
});
export type SplitOrderOutput = z.infer<typeof SplitOrderOutputSchema>;


export async function splitOrder(input: SplitOrderInput): Promise<SplitOrderOutput> {
  return splitOrderFlow(input);
}

const splitOrderPrompt = ai.definePrompt({
  name: 'splitOrderPrompt',
  input: { schema: SplitOrderInputSchema },
  output: { schema: SplitOrderOutputSchema },
  prompt: `You are an expert logistics and billing assistant for a small business. Your task is to split a list of order items into two separate lists: one for a "Factura Proforma" (an invoice for upfront payment) and one for a "Remito" (a delivery note for items to be paid later).

You will be given a list of all items in the order and a natural language prompt from the user explaining how they want to split them.

Your goal is to return a JSON object with two keys: "proformaItems" and "remitoItems".

**IMPORTANT RULES:**
1.  The total quantity for each unique productId across BOTH lists MUST exactly match the quantity in the original item list. Do not add, remove, or change the total quantity of any product.
2.  If an item is split (e.g., 5 units of ProductA go to proforma, 5 go to remito), you must create separate entries in each list.
3.  If the prompt is ambiguous, use a reasonable interpretation. For percentage splits, calculate the split based on the total value (quantity * unitPrice). Prioritize putting whole items in lists.
4.  If an item is fully assigned to one list, it should not appear in the other list. An empty list is valid if all items go to the other document.

**Order Items:**
{{#each items}}
- Product: {{{productName}}} (ID: {{{productId}}}), Quantity: {{{quantity}}}, Unit Price: {{{unitPrice}}}
{{/each}}

**User's Instruction:**
"{{{prompt}}}"

Based on this, provide the split in the required JSON format.
`,
});

const splitOrderFlow = ai.defineFlow(
  {
    name: 'splitOrderFlow',
    inputSchema: SplitOrderInputSchema,
    outputSchema: SplitOrderOutputSchema,
  },
  async (input) => {
    
    if (!input.items || input.items.length === 0) {
        return { proformaItems: [], remitoItems: [] };
    }

    const { output } = await splitOrderPrompt(input);
    if (!output) {
      throw new Error('The AI model did not return a valid split.');
    }
    
    // Here you could add validation to ensure the total quantities match, but we trust the prompt for now.

    return output;
  }
);
