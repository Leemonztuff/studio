
'use server';
/**
 * @fileOverview An AI flow to create an electronic invoice (Factura Electrónica)
 * for AFIP (Argentina's tax agency).
 *
 * - createAfipInvoice - A function that generates a legal invoice.
 * - CreateAfipInvoiceInput - Input schema for the invoice ID.
 * - CreateAfipInvoiceOutput - Output schema for the AFIP data.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { doc, getDoc, runTransaction } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Invoice } from '@/hooks/use-invoices';
import type { Client } from '@/hooks/use-clients';
import { Company } from '@/hooks/use-company';

const CreateAfipInvoiceInputSchema = z.object({
  companyId: z.string().describe("The ID of the company issuing the invoice."),
  invoiceId: z.string().describe("The ID of the PymeWise invoice document to process."),
});
export type CreateAfipInvoiceInput = z.infer<typeof CreateAfipInvoiceInputSchema>;

const CreateAfipInvoiceOutputSchema = z.object({
  success: z.boolean(),
  cae: z.string().optional().describe("The CAE (Código de Autorización Electrónico) returned by AFIP."),
  caeDueDate: z.string().optional().describe("The expiration date for the CAE."),
  error: z.string().optional(),
});
export type CreateAfipInvoiceOutput = z.infer<typeof CreateAfipInvoiceOutputSchema>;


export async function createAfipInvoice(input: CreateAfipInvoiceInput): Promise<CreateAfipInvoiceOutput> {
  return createAfipInvoiceFlow(input);
}

// Helper to map PymeWise tax condition to AFIP API ID
const getIvaConditionId = (condition?: string) => {
    switch (condition) {
        case 'Responsable Inscripto': return 1;
        case 'Monotributista': return 6;
        case 'Exento': return 4;
        case 'Consumidor Final': return 5;
        default: return 5;
    }
}

// Helper to map PymeWise document type to AFIP API ID
const getDocumentTypeId = (taxId?: string) => {
    // This is a simplification. A real implementation would need more robust logic.
    // 80 for CUIT, 96 for DNI.
    return taxId && (taxId.length === 11 || taxId.length === 13) ? 80 : 96;
}

const createAfipInvoiceFlow = ai.defineFlow(
  {
    name: 'createAfipInvoiceFlow',
    inputSchema: CreateAfipInvoiceInputSchema,
    outputSchema: CreateAfipInvoiceOutputSchema,
  },
  async ({ companyId, invoiceId }) => {
    const apiKey = process.env.AFIP_API_KEY;
    if (!apiKey) {
      throw new Error('AFIP_API_KEY is not configured in environment variables.');
    }

    try {
        let invoiceData: Invoice;
        let clientData: Client;
        let companyData: Company;

        // Use a transaction to ensure we read and write atomically.
        const result = await runTransaction(db, async (transaction) => {
            const invoiceRef = doc(db, `companies/${companyId}/invoices`, invoiceId);
            const invoiceSnap = await transaction.get(invoiceRef);
            if (!invoiceSnap.exists()) throw new Error("Invoice not found.");
            invoiceData = invoiceSnap.data() as Invoice;

            if (invoiceData.cae) {
                throw new Error(`La factura ya fue autorizada y tiene CAE: ${invoiceData.cae}`);
            }

            const clientRef = doc(db, `companies/${companyId}/clients`, invoiceData.clientId);
            const clientSnap = await transaction.get(clientRef);
            if (!clientSnap.exists()) throw new Error("Client not found.");
            clientData = clientSnap.data() as Client;
            
            const companyInfoRef = doc(db, `companies/${companyId}/info/data`);
            const companyInfoSnap = await transaction.get(companyInfoRef);
            if (!companyInfoSnap.exists()) throw new Error("Company info not found.");
            companyData = companyInfoSnap.data() as Company;

            // TODO: Fetch point of sale from company settings
            const pointOfSale = 1;

            const apiPayload = {
                invoice_date: new Date(invoiceData.date.seconds * 1000).toISOString().split('T')[0],
                point_of_sale: pointOfSale,
                invoice_type_id: 1, // 1 for 'Factura A', needs logic
                concept_id: 1, // 1 for 'Productos', needs logic
                document_type_id: getDocumentTypeId(clientData.taxId),
                document_number: clientData.taxId || '0',
                customer_name: invoiceData.clientName,
                customer_address: clientData.address || 'N/A',
                iva_condition_id: getIvaConditionId(clientData.taxCondition),
                currency_id: 1, // 1 for 'ARS'
                net_amount: invoiceData.subtotal,
                iva_amount: invoiceData.taxAmount,
                total: invoiceData.total,
                items: invoiceData.items.map(item => ({
                    description: item.productName,
                    quantity: item.quantity,
                    price: item.unitPrice,
                    iva_id: 5, // 5 for 21%
                })),
            };

            const response = await fetch('https://afip.andytool.com/api/v1/invoice', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`,
                },
                body: JSON.stringify(apiPayload),
            });

            if (!response.ok) {
                const errorBody = await response.json();
                throw new Error(`AFIP API Error: ${JSON.stringify(errorBody)}`);
            }

            const afipResult = await response.json();
            
            if (!afipResult.CAE || !afipResult.CAE_due_date) {
                throw new Error('La respuesta de la API de AFIP no contiene CAE.');
            }

            // Update the invoice in Firestore with AFIP data
            transaction.update(invoiceRef, {
                cae: afipResult.CAE,
                caeDueDate: afipResult.CAE_due_date,
                afipNumber: `${pointOfSale.toString().padStart(5, '0')}-${afipResult.invoice_number}`,
                status: 'authorized', // A new status to indicate it's a legal document
            });
            
            return {
                success: true,
                cae: afipResult.CAE,
                caeDueDate: afipResult.CAE_due_date,
            }
        });

        return result;

    } catch (error: any) {
        console.error("Error creating AFIP invoice:", error);
        return { success: false, error: error.message };
    }
  }
);
