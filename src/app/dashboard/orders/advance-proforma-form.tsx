
"use client";

import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2 } from "lucide-react";

export const advanceProformaSchema = z.object({
  type: z.enum(["percentage", "fixed"], { required_error: "Debe seleccionar un tipo de anticipo." }),
  percentage: z.coerce.number().min(1).max(100).optional(),
  amount: z.coerce.number().min(1).optional(),
}).refine((data) => {
  if (data.type === "percentage") return data.percentage !== undefined;
  if (data.type === "fixed") return data.amount !== undefined;
  return false;
}, {
  message: "Debe especificar un valor.",
  path: ["percentage"], // Show error on the first field
});

export type AdvanceProformaFormValues = z.infer<typeof advanceProformaSchema>;

interface AdvanceProformaFormProps {
  onSubmit: (values: AdvanceProformaFormValues) => void;
  isSaving?: boolean;
  orderTotal: number;
}

export function AdvanceProformaForm({ onSubmit, isSaving, orderTotal }: AdvanceProformaFormProps) {
  const form = useForm<AdvanceProformaFormValues>({
    resolver: zodResolver(advanceProformaSchema),
    defaultValues: {
      type: "percentage",
      percentage: 50,
    },
  });

  const watchType = form.watch("type");

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem className="space-y-3">
              <FormLabel>Tipo de Anticipo</FormLabel>
              <FormControl>
                <RadioGroup
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  className="flex space-x-4"
                >
                  <FormItem className="flex items-center space-x-2">
                    <FormControl>
                      <RadioGroupItem value="percentage" />
                    </FormControl>
                    <FormLabel className="font-normal">Porcentaje (%)</FormLabel>
                  </FormItem>
                  <FormItem className="flex items-center space-x-2">
                    <FormControl>
                      <RadioGroupItem value="fixed" />
                    </FormControl>
                    <FormLabel className="font-normal">Monto Fijo ($)</FormLabel>
                  </FormItem>
                </RadioGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {watchType === "percentage" && (
          <FormField
            control={form.control}
            name="percentage"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Porcentaje del Anticipo</FormLabel>
                <FormControl>
                  <Input type="number" placeholder="Ej: 50" {...field} value={field.value ?? ''}/>
                </FormControl>
                <FormDescription>
                  Se generará una proforma por el {field.value || 0}% del total (${(orderTotal * (field.value || 0) / 100).toFixed(2)}).
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        
        {watchType === "fixed" && (
            <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                <FormItem>
                    <FormLabel>Monto Fijo del Anticipo</FormLabel>
                    <FormControl>
                    <Input type="number" placeholder={`Ej: ${orderTotal / 2}`} {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormDescription>
                        El total del pedido es ${orderTotal.toFixed(2)}.
                    </FormDescription>
                    <FormMessage />
                </FormItem>
                )}
            />
        )}

        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Generando...' : 'Generar Proforma'}
        </Button>
      </form>
    </Form>
  );
}
