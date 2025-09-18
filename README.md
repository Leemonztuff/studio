# Firebase Studio

This is a NextJS starter in Firebase Studio.

To get started, take a look at src/app/page.tsx.

## Features Configuration

### CUIT Lookup (Argentina)

To enable the CUIT lookup feature for Argentinian clients, you need to obtain an API key from a service like [afipsdk.com](https://afipsdk.com).

1.  Sign up for a plan to get your API key.
2.  Add the key to the `.env` file:
    `CUIT_API_KEY=your_secret_api_key`

### AFIP Invoicing (Argentina)

To enable electronic invoicing for Argentina, you need an API key from a provider like the one documented [here](https://documenter.getpostman.com/view/17046114/TzzHjXM3).

1.  Obtain your API key from the service provider.
2.  Add the key to the `.env` file:
    `AFIP_API_KEY=your_secret_api_key`


### SaaS Subscriptions (Stripe)

To enable paid subscriptions for companies, you need to configure Stripe.

1.  **Create a Stripe Account:** Go to [stripe.com](https://stripe.com) and create a free account.
2.  **Get API Keys:** In your Stripe Dashboard, go to the [Developers > API keys](https://dashboard.stripe.com/apikeys) section.
    *   Copy the **Publishable key**.
    *   Click "Reveal test key" and copy the **Secret key**.
3.  **Add Keys to `.env`:**
    ```
    # .env
    STRIPE_SECRET_KEY="sk_test_..."
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."
    ```
4.  **Set App URL:** For Stripe redirects to work correctly, set your local development URL.
    `NEXT_PUBLIC_APP_URL="http://localhost:9002"`
5.  **Create a Product in Stripe:**
    *   Go to the [Products Dashboard](https://dashboard.stripe.com/products) and click "+ Add product".
    *   Give it a name (e.g., "PymeWise Pro Plan").
    *   Under "Pricing", set a price (e.g., $10) and select "Recurring".
    *   Save the product.
    *   On the product detail page, copy the **Price ID** (it will look like `price_...`).
    *   **Crucially, paste this Price ID into the `src/app/dashboard/settings/page.tsx` file where `testPriceId` is defined.**
6.  **Configure the Webhook:**
    *   While in development, you need the [Stripe CLI](https://stripe.com/docs/stripe-cli) to forward webhook events to your local server.
    *   Install it, then run: `stripe login`
    *   Run the following command to start forwarding events:
        ```bash
        stripe listen --forward-to http://localhost:9002/api/stripe/webhook
        ```
    *   Stripe CLI will print a **webhook signing secret** (it looks like `whsec_...`).
    *   Add this secret to your `.env` file:
        ```
        # .env
        STRIPE_WEBHOOK_SECRET="whsec_..."
        ```
    *   Keep this command running in a separate terminal while you test the checkout process.
