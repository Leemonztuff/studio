# Firebase Studio

This is a NextJS starter in Firebase Studio.

To get started, take a look at src/app/page.tsx.

## Features Configuration

### CUIT Lookup (Argentina)

To enable the CUIT lookup feature for Argentinian clients, you need to obtain an API key from a service like [afipsdk.com](https://afipsdk.com).

1.  Sign up for a plan to get your API key.
2.  Add the key to the `.env` file:
    `CUIT_API_KEY=your_secret_api_key`

### SaaS Subscriptions (Stripe)

To enable paid subscriptions for companies, you need to configure Stripe.

1.  **Get API Keys:** Find your secret and publishable keys in your [Stripe Dashboard](https://dashboard.stripe.com/apikeys).
2.  **Add Keys to `.env`:**
    ```
    STRIPE_SECRET_KEY="sk_test_..."
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."
    ```
3.  **Set App URL:** For Stripe redirects to work correctly, set your local development URL.
    `NEXT_PUBLIC_APP_URL="http://localhost:9002"`
4.  **Create a Product in Stripe:**
    *   Go to the [Stripe Products Dashboard](https://dashboard.stripe.com/products) and create a new product (e.g., "PymeWise Pro Plan").
    *   Add a price to this product (e.g., $10/month).
    *   Copy the Price ID (it will look like `price_...`).
    *   You will need this ID to configure the checkout flow in the code.
