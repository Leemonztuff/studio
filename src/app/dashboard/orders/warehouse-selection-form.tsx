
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
import { Loader2 } from "lucide-react";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";
import { useWarehouses } from "@/hooks/use-warehouses";


export const warehouseSelectionSchema = z.object({
  warehouseId: z.string().min(1, "Debes seleccionar un almacén."),
});

export type WarehouseSelectionFormValues = z.infer<typeof warehouseSelectionSchema>;

interface WarehouseSelectionFormProps {
  onSubmit: (warehouseId: string) => void;
  isSaving?: boolean;
}

export function WarehouseSelectionForm({ onSubmit, isSaving }: WarehouseSelectionFormProps) {
  const { warehouses, loading: loadingWarehouses } = useWarehouses();
  
  const form = useForm<WarehouseSelectionFormValues>({
    resolver: zodResolver(warehouseSelectionSchema),
    defaultValues: {
      warehouseId: warehouses.find(w => w.isDefault)?.id || "",
    },
  });

  const warehouseOptions: ComboboxOption[] = warehouses.map(w => ({ value: w.id, label: w.name }));

  const handleSubmit = (values: WarehouseSelectionFormValues) => {
    onSubmit(values.warehouseId);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="warehouseId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Almacén de Origen</FormLabel>
                <FormControl>
                    <Combobox
                        options={warehouseOptions}
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Seleccionar almacén..."
                        searchPlaceholder="Buscar almacén..."
                        emptyText={loadingWarehouses ? "Cargando..." : "No se encontraron almacenes."}
                    />
                </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Generando Remito...' : 'Confirmar y Generar Remito'}
        </Button>
      </form>
    </Form>
  );
}
