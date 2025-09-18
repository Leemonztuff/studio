'use server';
/**
 * @fileOverview A Genkit flow to create a Stripe Checkout session for subscriptions.
 *
 * - createCheckoutSession - Creates a Stripe session and returns the ID.
 */
import { ai } from '@/ai/genkit';
import { z } from 'zod';
import Stripe from 'stripe';

const CreateCheckoutSessionInputSchema = z.object({
  priceId: z.string().describe("The ID of the Stripe Price object."),
  userStripeId: z.string().describe("The Stripe Customer ID of the user."),
  userUid: z.string().describe("The Firebase Auth UID of the user."),
  companyId: z.string().describe("The ID of the company being subscribed."),
});

const CreateCheckoutSessionOutputSchema = z.object({
  sessionId: z.string().describe("The ID of the created Stripe Checkout Session."),
});

// This function will NOT be exported directly to the client.
// It contains sensitive logic.
const createCheckoutSessionFlow = ai.defineFlow(
  {
    name: 'createCheckoutSessionFlow',
    inputSchema: CreateCheckoutSessionInputSchema,
    outputSchema: CreateCheckoutSessionOutputSchema,
  },
  async (input) => {
    const stripeApiKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeApiKey) {
      throw new Error('STRIPE_SECRET_KEY is not configured in environment variables.');
    }

    const stripe = new Stripe(stripeApiKey);

    const successUrl = `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/settings`;

    try {
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price: input.priceId,
            quantity: 1,
          },
        ],
        mode: 'subscription',
        success_url: successUrl,
        cancel_url: cancelUrl,
        customer: input.userStripeId,
        // Pass metadata to the webhook to identify the user and company
        subscription_data: {
          metadata: {
            userUid: input.userUid,
            companyId: input.companyId,
          }
        }
      });

      if (!session.id) {
        throw new Error('Failed to create a Stripe session ID.');
      }

      return { sessionId: session.id };
    } catch (error: any) {
      console.error('Stripe API error:', error);
      throw new Error(`Error creating Stripe Checkout session: ${error.message}`);
    }
  }
);


// This is the exported wrapper function that clients will call.
export async function createCheckoutSession(
  input: z.infer<typeof CreateCheckoutSessionInputSchema>
): Promise<z.infer<typeof CreateCheckoutSessionOutputSchema>> {
  return createCheckoutSessionFlow(input);
}
