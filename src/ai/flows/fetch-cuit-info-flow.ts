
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
  
  let apiKey = process.env.NEXT_PUBLIC_CUIT_API_KEY;
  if (!apiKey) {
    console.error("CUIT API Key not found in environment variables. Make sure NEXT_PUBLIC_CUIT_API_KEY is set.");
    return null; 
  }
  
  // Clean the API key from potential quotes
  apiKey = apiKey.replace(/"/g, '');

  const apiUrl = `https://api.afipsdk.com/v1/taxpayer/${cuit}`;
  
  console.log(`Calling API: ${apiUrl}`);
  try {
    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error(`API call failed with status: ${response.status}. Response: ${errorBody}`);
      return null;
    }

    const data = await response.json();
    console.log("API response received:", data);

    if (!data.data) {
        console.error("API response does not contain 'data' field.");
        return null;
    }

    const taxpayerData = data.data;

    // Mapping fields from afipsdk.com response to our schema
    const fiscalAddress = taxpayerData.address?.find((a: any) => a.type === 'FISCAL');
    const fullAddress = fiscalAddress ? `${fiscalAddress.address}, ${fiscalAddress.locality}, ${fiscalAddress.province}` : "";
    
    let taxCondition = "Consumidor Final"; // Default value
    if (taxpayerData.taxes) {
        const hasIVATax = taxpayerData.taxes.some((tax: any) => tax.taxId === 30); // 30 is IVA
        if (hasIVATax) {
            taxCondition = "Responsable Inscripto";
        } else {
            const isMonotributo = taxpayerData.taxes.some((tax: any) => tax.taxId === 20); // 20 is Monotributo
            if (isMonotributo) {
                taxCondition = "Monotributista";
            } else if (taxpayerData.taxes.length > 0) {
                 taxCondition = "Exento";
            }
        }
    }


    const mappedData: FetchCuitInfoOutput = {
      name: taxpayerData.name,
      taxId: taxpayerData.taxId,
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
