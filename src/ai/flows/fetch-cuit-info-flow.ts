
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
 * Fetches data from a third-party CUIT API (afipsdk.com).
 * 
 * @param cuit The CUIT number to look up.
 * @returns A promise that resolves to the taxpayer's data or null if not found.
 */
async function fetchDataFromCuitApi(cuit: string): Promise<FetchCuitInfoOutput | null> {
  const apiKey = process.env.CUIT_API_KEY;

  if (!apiKey) {
    console.error("CUIT_API_KEY not found in environment variables.");
    // In a real app, you might want to throw an error that the frontend can catch and display
    // a more user-friendly message, like "Service not configured".
    return null; 
  }
  
  // Clean the API key from potential quotes or extra spaces.
  const cleanedApiKey = apiKey.replace(/"/g, '').trim();

  const apiUrl = `https://api.afipsdk.com/v1/taxpayer/${cuit}`;
  
  console.log(`Calling AFIP SDK API: ${apiUrl}`);
  try {
    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${cleanedApiKey}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      // If the response is not OK, read the body to get the error message from the API.
      const errorBody = await response.text();
      console.error(`API call failed with status: ${response.status}. Response: ${errorBody}`);
      // Return null to indicate failure. The frontend will show a generic error.
      return null;
    }

    const data = await response.json();
    console.log("API response received:", data);

    if (!data.data) {
        console.error("API response is OK but does not contain the 'data' field as expected.");
        return null;
    }

    const taxpayerData = data.data;

    // Map fields from afipsdk.com response to our schema
    const fiscalAddress = taxpayerData.address?.find((a: any) => a.type === 'FISCAL');
    const fullAddress = fiscalAddress 
      ? `${fiscalAddress.address}, ${fiscalAddress.locality}, ${fiscalAddress.province}` 
      : (taxpayerData.address && taxpayerData.address[0] ? `${taxpayerData.address[0].address}, ${taxpayerData.address[0].locality}` : "");
    
    // Determine tax condition
    let taxCondition = "Consumidor Final"; // Default
    if (taxpayerData.taxes?.length > 0) {
        // Tax ID for IVA Responsable Inscripto is 30. For Monotributo it's 20.
        const isRI = taxpayerData.taxes.some((tax: any) => tax.taxId === 30);
        const isMonotributo = taxpayerData.taxes.some((tax: any) => tax.taxId === 20);

        if (isRI) {
            taxCondition = "Responsable Inscripto";
        } else if (isMonotributo) {
            taxCondition = "Monotributista";
        } else {
            // If neither, but has other taxes, it could be Exento. This is an assumption.
            taxCondition = "Exento";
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
    console.error("An unexpected error occurred during the API call:", error);
    // This will catch network errors or other issues with the fetch call itself.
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
    
    const taxpayerData = await fetchDataFromCuitApi(input.cuit);

    if (taxpayerData) {
      return taxpayerData;
    }
    
    // If the API call fails or returns no data, we return an object with empty strings.
    // The UI is designed to handle this by showing a "not found" message.
    return {
        name: "",
        taxId: "",
        address: "",
        taxCondition: ""
    };
  }
);
