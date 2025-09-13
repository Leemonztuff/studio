# Firebase Studio

This is a NextJS starter in Firebase Studio.

To get started, take a look at src/app/page.tsx.

## CUIT Lookup Feature

To enable the CUIT lookup feature for Argentinian clients, you need to obtain an API key from a service like [afipsdk.com](https://afipsdk.com).

1.  Sign up for a plan to get your API key.
2.  Add the key to the `.env` file in the root of the project:
    `NEXT_PUBLIC_CUIT_API_KEY="your_secret_api_key"`
