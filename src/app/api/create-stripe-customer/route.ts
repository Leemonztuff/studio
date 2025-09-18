
import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';

// This is a temporary solution to create a Stripe customer on demand.
// In a real app, you might want to secure this endpoint more robustly.
// We are not using Genkit here to avoid circular dependencies and keep it lightweight.

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: NextRequest) {
    try {
        // A real implementation should get the user from a secure server-side session.
        // For this prototype, we'll rely on the client being authenticated,
        // but this endpoint is technically open.
        // We'll assume the client-side code will only call this for the logged-in user.
        
        // A more secure way would be to get the user token from the Authorization header.
        const authorization = req.headers.get('Authorization');
        if (!authorization?.startsWith('Bearer ')) {
            return new NextResponse('Unauthorized', { status: 401 });
        }
        const idToken = authorization.split('Bearer ')[1];
        const decodedToken = await auth.verifyIdToken(idToken);
        const uid = decodedToken.uid;

        const userDocRef = doc(db, 'users', uid);
        const userDoc = await getDoc(userDocRef);

        if (!userDoc.exists()) {
             return new NextResponse('User not found in Firestore', { status: 404 });
        }
        
        const userData = userDoc.data();

        if (userData.stripeId) {
             return NextResponse.json({ customerId: userData.stripeId });
        }

        const customer = await stripe.customers.create({
            email: userData.email,
            name: userData.displayName,
        });

        return NextResponse.json({ customerId: customer.id });

    } catch (error: any) {
        console.error('API Error creating stripe customer:', error);
        return new NextResponse(error.message, { status: 500 });
    }
}
