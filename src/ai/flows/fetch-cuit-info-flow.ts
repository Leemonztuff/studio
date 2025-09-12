
'use server';
/**
 * @fileOverview An AI flow to fetch Argentinian taxpayer information by CUIT.
 *
 * - fetchCuitInfo - A function that fetches taxpayer info.
 * - FetchCuitInfoInput - Input schema for the CUIT.
 * - FetchCuitInfoOutput - Output schema for the taxpayer data.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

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
 * This function now contains the logic to call a real external service.
 * 
 * @param cuit The CUIT number to look up.
 * @returns A promise that resolves to the taxpayer's data or null if not found.
 */
async function fetchDataFromCuitApi(cuit: string): Promise<FetchCuitInfoOutput | null> {
  console.log(`Executing real API call for CUIT: ${cuit}`);
  
  // 1. Get the API Key from environment variables for security.
  const apiKey = process.env.CUIT_API_KEY;
  if (!apiKey) {
    console.error("CUIT API Key not found in environment variables.");
    // In a real app, you might want to throw an error or handle this more gracefully.
    return null; 
  }

  // 2. Define the endpoint URL for the third-party service.
  // This is an example URL, you'd replace it with the one from your chosen provider.
  const apiUrl = `https://api.proveedor-cuit.com/v1/taxpayer/${cuit}`;

  try {
    // 3. Make the actual network request using fetch.
    const response = await fetch(apiUrl, {
      headers: {
        'Authorization': `Bearer ${apiKey}`, // Common authentication method
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      // If the API returns an error (e.g., 404 Not Found, 401 Unauthorized)
      console.error(`API call failed with status: ${response.status}`);
      return null;
    }

    // 4. Parse the JSON response from the API.
    const data = await response.json();

    // 5. Map the fields from the API response to our internal `FetchCuitInfoOutput` schema.
    // The field names ('razonSocial', 'domicilioFiscal', etc.) will depend on your specific provider.
    const mappedData: FetchCuitInfoOutput = {
      name: data.businessName || data.fullName || data.razonSocial, // Handle different possible field names
      taxId: data.cuit || data.taxId,
      address: data.fiscalAddress ? `${data.fiscalAddress.street} ${data.fiscalAddress.number}, ${data.fiscalAddress.city}` : data.domicilioFiscal,
      taxCondition: data.taxCondition || data.condicionIva,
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
