import { config } from 'dotenv';
config();

import '@/ai/flows/ai-sales-report-summary.ts';
import '@/ai/flows/fetch-cuit-info-flow.ts';
import '@/ai/flows/split-order-flow.ts';
import '@/ai/flows/create-checkout-session.ts';
import '@/ai/flows/create-afip-invoice-flow.ts';
import '@/ai/flows/approve-inventory-adjustment-flow.ts';
