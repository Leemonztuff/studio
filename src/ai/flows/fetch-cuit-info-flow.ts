
'use server';
/**
 * @fileOverview An AI flow to fetch Argentinian taxpayer information by CUIT.
 *
 * - fetchCuitInfo - A function that fetches taxpayer info.
 * - FetchCuitInfoInput - Input schema for the CUIT.
 * - FetchCuitInfoOutput - Output schema for the taxpayer data.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const FetchCuitInfoInputSchema = z.object({
  cuit: z.string().describe('The 11-digit CUIT number of the Argentinian taxpayer to look up.'),
});
export type FetchCuitInfoInput = z.infer<typeof FetchCuitInfoInputSchema>;

const FetchCuitInfoOutputSchema = z.object({
  name: z.string().describe("The full name or business name of the taxpayer."),
  taxId: z.string().describe("The CUIT number of the taxpayer."),
  address: z.string().describe("The registered fiscal address of the taxpayer."),
  taxCondition: z.string().describe("The taxpayer's condition regarding IVA tax (e.g., 'Responsable Inscripto', 'Monotributista', 'Exento')."),
});
export type FetchCuitInfoOutput = z.infer<typeof FetchCuitInfoOutputSchema>;

export async function fetchCuitInfo(input: FetchCuitInfoInput): Promise<FetchCuitInfoOutput> {
  return fetchCuitInfoFlow(input);
}


/**
 * Fetches data from a third-party CUIT API.
 * This function now contains the logic to call a real external service (afipsdk.com).
 * 
 * @param cuit The CUIT number to look up.
 * @returns A promise that resolves to the taxpayer's data or null if not found.
 */
async function fetchDataFromCuitApi(cuit: string): Promise<FetchCuitInfoOutput | null> {
  console.log(`Executing real API call for CUIT: ${cuit}`);
  
  const apiKey = process.env.NEXT_PUBLIC_CUIT_API_KEY;
  if (!apiKey) {
    console.error("CUIT API Key not found in environment variables.");
    // In a real app, you might want to throw an error or handle this more gracefully.
    return null; 
  }

  const apiUrl = `https://api.afipsdk.com/v1/taxpayer/${cuit}`;

  try {
    const response = await fetch(apiUrl, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      console.error(`API call failed with status: ${response.status}`);
      return null;
    }

    const data = await response.json();

    // Mapping fields from afipsdk.com response to our schema
    const fiscalAddress = data.address?.find((a: any) => a.type === 'FISCAL');
    const fullAddress = fiscalAddress ? `${fiscalAddress.address}, ${fiscalAddress.locality}, ${fiscalAddress.province}` : "";
    
    let taxCondition = "Consumidor Final"; // Default value
    if (data.taxes) {
        const hasIVATax = data.taxes.some((tax: any) => tax.taxDesc.toUpperCase().includes('IVA'));
        if (hasIVATax) {
            taxCondition = "Responsable Inscripto";
        } else {
            // This is a simplification. A taxpayer could be 'Exento' or 'Monotributista'.
            // AFIPSDK might provide a more direct field for this. For now, we'll check for Monotributo.
            const isMonotributo = data.taxes.some((tax: any) => tax.taxDesc.toUpperCase().includes('MONOTRIBUTO'));
            if (isMonotributo) {
                taxCondition = "Monotributista";
            } else if (data.taxes.length > 0) {
                 taxCondition = "Exento";
            }
        }
    }


    const mappedData: FetchCuitInfoOutput = {
      name: data.name,
      taxId: data.taxId,
      address: fullAddress,
      taxCondition: taxCondition,
    };

    return mappedData;

  } catch (error) {
    console.error("Error during API call:", error);
    return null;
  }
}


const fetchCuitInfoFlow = ai.defineFlow(
  {
    name: 'fetchCuitInfoFlow',
    inputSchema: FetchCuitInfoInputSchema,
    outputSchema: FetchCuitInfoOutputSchema,
  },
  async (input) => {
    
    // We now call our function that connects to the real API.
    const taxpayerData = await fetchDataFromCuitApi(input.cuit);

    if (taxpayerData) {
      return taxpayerData;
    }
    
    // If no data is found, return an empty object to satisfy the schema.
    // The UI will handle the "not found" message.
    return {
        name: "",
        taxId: "",
        address: "",
        taxCondition: ""
    };
  }
);
