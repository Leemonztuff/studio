/**
 * @fileoverview Stripe Webhook API Route
 *
 * This endpoint listens for events from Stripe and processes them accordingly.
 * It's crucial for updating the application's state based on payment events,
 * such as successful checkouts and subscription updates.
 */

import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { headers } from 'next/headers';
import { db } from '@/lib/firebase';
import { doc, setDoc, Timestamp } from 'firebase/firestore';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

const relevantEvents = new Set([
  'checkout.session.completed',
  'customer.subscription.updated',
  'customer.subscription.deleted',
]);

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = headers().get('stripe-signature') as string;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event: Stripe.Event;

  try {
    if (!sig || !webhookSecret) {
      console.log('Webhook signature or secret is missing.');
      return new Response('Webhook secret not configured.', { status: 400 });
    }
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
  } catch (err: any) {
    console.error(`Error verifying webhook signature: ${err.message}`);
    return new Response(`Webhook Error: ${err.message}`, { status: 400 });
  }
  
  console.log('Received Stripe event:', event.type);

  if (relevantEvents.has(event.type)) {
    try {
      switch (event.type) {
        case 'checkout.session.completed': {
          const checkoutSession = event.data.object as Stripe.Checkout.Session;
          if (checkoutSession.mode === 'subscription') {
            const subscriptionId = checkoutSession.subscription;
            const userUid = checkoutSession.metadata?.userUid;

            if (!subscriptionId || !userUid) {
                throw new Error('Missing subscriptionId or userUid in checkout session.');
            }

            const subscription = await stripe.subscriptions.retrieve(subscriptionId as string);
            
            const subscriptionRef = doc(db, `customers/${userUid}/subscriptions`, subscription.id);
            
            await setDoc(subscriptionRef, {
                status: subscription.status,
                price: doc(db, 'products', subscription.items.data[0].price.product as string, 'prices', subscription.items.data[0].price.id),
                product: doc(db, 'products', subscription.items.data[0].price.product as string),
                current_period_start: Timestamp.fromMillis(subscription.current_period_start * 1000),
                current_period_end: Timestamp.fromMillis(subscription.current_period_end * 1000),
                cancel_at_period_end: subscription.cancel_at_period_end,
                ended_at: subscription.ended_at ? Timestamp.fromMillis(subscription.ended_at * 1000) : null,
            });
            console.log(`Subscription created/updated in Firestore for user ${userUid}`);
          }
          break;
        }
        // Handle other events like subscription updates or cancellations if needed
        // case 'customer.subscription.updated':
        // case 'customer.subscription.deleted':
        //   // ... logic to update Firestore
        //   break;
        default:
          console.log(`Unhandled relevant event type: ${event.type}`);
      }
    } catch (error) {
      console.error('Error processing webhook event:', error);
      return new Response(
        'Webhook handler failed. View logs for more details.',
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ received: true });
}
