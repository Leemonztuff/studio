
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
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { Covenant } from "@/hooks/use-covenants";
import { usePricelists } from "@/hooks/use-pricelists";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";

export const covenantSchema = z.object({
  name: z.string().min(3, "El nombre es obligatorio."),
  description: z.string().optional(),
  pricelistId: z.string().optional(),
});

export type CovenantFormValues = z.infer<typeof covenantSchema>;

interface CovenantFormProps {
  onSubmit: (values: CovenantFormValues) => void;
  defaultValues?: Covenant | null;
  isSaving?: boolean;
}

export function CovenantForm({ onSubmit, defaultValues, isSaving }: CovenantFormProps) {
  const { pricelists, loading: loadingPricelists } = usePricelists();
  
  const form = useForm<CovenantFormValues>({
    resolver: zodResolver(covenantSchema),
    defaultValues: {
      name: defaultValues?.name || "",
      description: defaultValues?.description || "",
      pricelistId: defaultValues?.pricelistId || "",
    },
  });

  const pricelistOptions: ComboboxOption[] = pricelists.map(p => ({
    value: p.id,
    label: p.name,
  }));

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre del Convenio</FormLabel>
              <FormControl>
                <Input placeholder="Ej: Convenio Mayorista" {...field} />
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
                <Textarea placeholder="Describe las condiciones principales de este convenio..." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <FormField
          control={form.control}
          name="pricelistId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Lista de Precios Asociada (Opcional)</FormLabel>
              <FormControl>
                 <Combobox
                    options={pricelistOptions}
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="Seleccionar lista de precios..."
                    searchPlaceholder="Buscar lista..."
                    emptyText={loadingPricelists ? "Cargando..." : "No se encontraron listas."}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando...' : 'Guardar Convenio'}
        </Button>
      </form>
    </Form>
  );
}
