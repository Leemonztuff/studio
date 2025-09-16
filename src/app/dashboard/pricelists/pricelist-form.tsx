
"use client";

import { z } from "zod";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { Pricelist } from "@/hooks/use-pricelists";
import { useProducts } from "@/hooks/use-products";
import { ScrollArea } from "@/components/ui/scroll-area";


export const pricelistSchema = z.object({
  name: z.string().min(3, "El nombre es obligatorio."),
  description: z.string().optional(),
  prices: z.record(z.coerce.number().min(0, "El precio debe ser positivo.")),
});

export type PricelistFormValues = z.infer<typeof pricelistSchema>;

interface PricelistFormProps {
  onSubmit: (values: PricelistFormValues) => void;
  defaultValues?: Pricelist | null;
  isSaving?: boolean;
}

export function PricelistForm({ onSubmit, defaultValues, isSaving }: PricelistFormProps) {
  const { products, loading: loadingProducts } = useProducts();

  const form = useForm<PricelistFormValues>({
    resolver: zodResolver(pricelistSchema),
    defaultValues: {
      name: defaultValues?.name || "",
      description: defaultValues?.description || "",
      prices: defaultValues?.prices || {},
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="space-y-4">
            <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
                <FormItem>
                <FormLabel>Nombre de la Lista</FormLabel>
                <FormControl>
                    <Input placeholder="Ej: Lista Minorista 2024" {...field} />
                </FormControl>
                <FormMessage />
                </FormItem>
            )}
            />
            
            <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
                <FormItem>
                <FormLabel>Descripción (Opcional)</FormLabel>
                <FormControl>
                    <Textarea placeholder="Lista de precios para clientes minoristas..." {...field} />
                </FormControl>
                <FormMessage />
                </FormItem>
            )}
            />
        </div>

        <div>
            <h3 className="text-lg font-semibold mb-2">Precios de Productos</h3>
             <ScrollArea className="h-72 w-full rounded-md border p-4">
                <div className="space-y-4">
                {loadingProducts ? (
                    <p>Cargando productos...</p>
                ) : (
                    products.map((product) => (
                         <FormField
                            key={product.id}
                            control={form.control}
                            name={`prices.${product.id}`}
                            render={({ field }) => (
                                <FormItem className="grid grid-cols-3 items-center gap-4">
                                <FormLabel className="col-span-2">{product.name}</FormLabel>
                                <FormControl>
                                    <Input 
                                        type="number" 
                                        step="0.01" 
                                        placeholder={`Base: $${product.price}`} 
                                        {...field}
                                        value={field.value ?? ''}
                                        onChange={e => field.onChange(e.target.valueAsNumber)}
                                    />
                                </FormControl>
                                </FormItem>
                            )}
                        />
                    ))
                )}
                </div>
            </ScrollArea>
        </div>

        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando Lista...' : 'Guardar Lista de Precios'}
        </Button>
      </form>
    </Form>
  );
}
