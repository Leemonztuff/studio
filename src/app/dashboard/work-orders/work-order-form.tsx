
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
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { DatePicker } from "@/components/ui/date-picker";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";
import { useProducts } from "@/hooks/use-products";
import { useWarehouses } from "@/hooks/use-warehouses";
import { Separator } from "@/components/ui/separator";

export const workOrderSchema = z.object({
  description: z.string().min(3, "La descripción es obligatoria."),
  date: z.date({ required_error: "La fecha es obligatoria." }),
  sourceWarehouseId: z.string().min(1, "El almacén de origen es obligatorio."),
  destinationWarehouseId: z.string().min(1, "El almacén de destino es obligatorio."),
  sourceMaterials: z.array(z.object({
    productId: z.string().min(1, "Selecciona un producto."),
    quantity: z.coerce.number().min(0.001, "La cantidad debe ser mayor a 0."),
  })).min(1, "Debes añadir al menos un material de origen."),
  resultingProduct: z.object({
    productId: z.string().min(1, "Selecciona un producto resultante."),
    quantity: z.coerce.number().min(1, "La cantidad debe ser al menos 1."),
  }),
  notes: z.string().optional(),
});

export type WorkOrderFormValues = z.infer<typeof workOrderSchema>;

interface WorkOrderFormProps {
  onSubmit: (values: WorkOrderFormValues) => void;
  isSaving?: boolean;
}

export function WorkOrderForm({ onSubmit, isSaving }: WorkOrderFormProps) {
  const { products, loading: loadingProducts } = useProducts();
  const { warehouses, loading: loadingWarehouses } = useWarehouses();

  const form = useForm<WorkOrderFormValues>({
    resolver: zodResolver(workOrderSchema),
    defaultValues: {
      date: new Date(),
      sourceMaterials: [{ productId: "", quantity: 1 }],
      resultingProduct: { productId: "", quantity: 1 },
      notes: "",
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "sourceMaterials",
  });

  const productOptions: ComboboxOption[] = products.map(p => ({ value: p.id, label: p.name }));
  const warehouseOptions: ComboboxOption[] = warehouses.map(w => ({ value: w.id, label: w.name }));

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Descripción de la Orden</FormLabel>
              <FormControl>
                <Input placeholder="Ej: Serigrafiado de 100 potes" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField
            control={form.control}
            name="sourceWarehouseId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Almacén de Origen</FormLabel>
                <FormControl>
                  <Combobox options={warehouseOptions} value={field.value} onChange={field.onChange} placeholder="Seleccionar..." emptyText={loadingWarehouses ? "Cargando..." : "No hay almacenes."} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="destinationWarehouseId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Almacén de Destino</FormLabel>
                <FormControl>
                   <Combobox options={warehouseOptions} value={field.value} onChange={field.onChange} placeholder="Seleccionar..." emptyText={loadingWarehouses ? "Cargando..." : "No hay almacenes."} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
           <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem className="flex flex-col pt-1.5">
                <FormLabel>Fecha de Inicio</FormLabel>
                <FormControl className="mt-auto">
                    <DatePicker date={field.value} setDate={field.onChange} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <Separator />
        
        <div className="space-y-4">
            <div>
                <FormLabel>Materiales de Origen (Salen de Stock)</FormLabel>
                <FormDescription>Productos que se consumirán en esta orden de trabajo.</FormDescription>
            </div>
            {fields.map((field, index) => (
              <div key={field.id} className="grid grid-cols-12 gap-2 items-start">
                <FormField
                  control={form.control}
                  name={`sourceMaterials.${index}.productId`}
                  render={({ field: controllerField }) => (
                    <FormItem className="col-span-8">
                      <FormControl>
                        <Combobox options={productOptions} value={controllerField.value} onChange={controllerField.onChange} placeholder="Seleccionar material..." emptyText={loadingProducts ? "Cargando..." : "No hay productos."} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`sourceMaterials.${index}.quantity`}
                  render={({ field }) => (
                    <FormItem className="col-span-3">
                      <FormControl>
                        <Input type="number" placeholder="Cant." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="button" variant="destructive" size="icon" className="col-span-1" onClick={() => remove(index)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => append({ productId: "", quantity: 1 })}>
              <Plus className="mr-2 h-4 w-4" />
              Añadir Material
            </Button>
        </div>
        
        <Separator />

        <div className="space-y-2">
            <div>
                <FormLabel>Producto Resultante (Entra a Stock)</FormLabel>
                <FormDescription>Producto que se creará y se añadirá al inventario al completar la orden.</FormDescription>
            </div>
            <div className="grid grid-cols-12 gap-2 items-start">
                 <FormField
                  control={form.control}
                  name="resultingProduct.productId"
                  render={({ field }) => (
                    <FormItem className="col-span-8">
                      <FormControl>
                        <Combobox options={productOptions} value={field.value} onChange={field.onChange} placeholder="Seleccionar producto..." emptyText={loadingProducts ? "Cargando..." : "No hay productos."} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="resultingProduct.quantity"
                  render={({ field }) => (
                    <FormItem className="col-span-4">
                      <FormControl>
                        <Input type="number" placeholder="Cant." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
            </div>
        </div>

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notas Adicionales (Opcional)</FormLabel>
              <FormControl>
                <Textarea placeholder="Ej: Contacto del taller, fecha de entrega estimada..." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isSaving} className="w-full">
          {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando...' : 'Guardar Orden de Trabajo'}
        </Button>
      </form>
    </Form>
  );
}
