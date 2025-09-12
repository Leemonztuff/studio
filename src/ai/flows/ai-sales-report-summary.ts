'use server';
/**
 * @fileOverview AI-powered tool that generates basic sales report summaries based on selected parameters.
 *
 * - generateSalesReportSummary - A function that handles the sales report summary generation process.
 * - GenerateSalesReportSummaryInput - The input type for the generateSalesReportSummary function.
 * - GenerateSalesReportSummaryOutput - The return type for the generateSalesReportSummary function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateSalesReportSummaryInputSchema = z.object({
  timePeriod: z.enum(['daily', 'weekly', 'monthly', 'yearly']).describe('The time period for the sales report.'),
  productCategory: z.string().optional().describe('The product category to include in the sales report.'),
  salesTarget: z.number().optional().describe('The sales target for the specified period.'),
});
export type GenerateSalesReportSummaryInput = z.infer<typeof GenerateSalesReportSummaryInputSchema>;

const GenerateSalesReportSummaryOutputSchema = z.object({
  summary: z.string().describe('A summary of the sales report based on the selected parameters.'),
});
export type GenerateSalesReportSummaryOutput = z.infer<typeof GenerateSalesReportSummaryOutputSchema>;

export async function generateSalesReportSummary(input: GenerateSalesReportSummaryInput): Promise<GenerateSalesReportSummaryOutput> {
  return generateSalesReportSummaryFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateSalesReportSummaryPrompt',
  input: {schema: GenerateSalesReportSummaryInputSchema},
  output: {schema: GenerateSalesReportSummaryOutputSchema},
  prompt: `You are an AI assistant specialized in generating sales report summaries.

  Generate a concise sales report summary based on the following parameters:

  Time Period: {{{timePeriod}}}
  {{#if productCategory}}Product Category: {{{productCategory}}}{{/if}}
  {{#if salesTarget}}Sales Target: {{{salesTarget}}}{{/if}}

  Provide key insights and trends in the summary.
  `,
});

const generateSalesReportSummaryFlow = ai.defineFlow(
  {
    name: 'generateSalesReportSummaryFlow',
    inputSchema: GenerateSalesReportSummaryInputSchema,
    outputSchema: GenerateSalesReportSummaryOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
