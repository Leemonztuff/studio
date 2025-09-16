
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
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useClients } from "@/hooks/use-clients";
import { useProducts } from "@/hooks/use-products";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
import { Proforma } from "@/hooks/use-proformas";

export const proformaSchema = z.object({
  clientId: z.string().min(1, "Debes seleccionar un cliente."),
  date: z.date({ required_error: "La fecha es obligatoria." }),
  validUntil: z.date().optional(),
  items: z.array(z.object({
    productId: z.string().min(1, "Selecciona un producto."),
    quantity: z.coerce.number().min(1, "La cantidad debe ser al menos 1."),
    unitPrice: z.coerce.number().min(0, "El precio no puede ser negativo."),
  })).min(1, "La factura proforma debe tener al menos un ítem."),
  notes: z.string().optional(),
  paymentTerms: z.string().optional(),
  dueDate: z.date().optional(),
});

export type ProformaFormValues = z.infer<typeof proformaSchema>;

interface ProformaFormProps {
  onSubmit: (values: ProformaFormValues) => void;
  defaultValues?: Proforma | null;
  isSaving?: boolean;
}

export function ProformaForm({ onSubmit, defaultValues, isSaving }: ProformaFormProps) {
  const { clients, loading: loadingClients } = useClients();
  const { products, loading: loadingProducts } = useProducts();

  const form = useForm<ProformaFormValues>({
    resolver: zodResolver(proformaSchema),
    defaultValues: defaultValues ? {
      clientId: defaultValues.clientId,
      date: defaultValues.date.toDate(),
      validUntil: defaultValues.validUntil?.toDate(),
      items: defaultValues.items.map(item => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
      notes: defaultValues.notes || "",
      paymentTerms: defaultValues.paymentTerms || "",
      dueDate: defaultValues.dueDate?.toDate(),
    } : {
      date: new Date(),
      items: [{ productId: "", quantity: 1, unitPrice: 0 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const clientOptions: ComboboxOption[] = clients.map(client => ({ value: client.id, label: client.name }));
  const productOptions: ComboboxOption[] = products.map(product => ({ value: product.id, label: product.name }));
  
  const handleProductChange = (productId: string, index: number) => {
    const product = products.find(p => p.id === productId);
    if (product) {
        form.setValue(`items.${index}.unitPrice`, product.price);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField
                control={form.control}
                name="clientId"
                render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                        <FormLabel>Cliente</FormLabel>
                        <FormControl>
                            <Combobox
                                options={clientOptions}
                                value={field.value}
                                onChange={field.onChange}
                                placeholder="Seleccionar cliente..."
                                searchPlaceholder="Buscar cliente..."
                                emptyText={loadingClients ? "Cargando..." : "No se encontraron clientes."}
                            />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
             <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                    <FormItem className="flex flex-col">
                        <FormLabel>Fecha</FormLabel>
                        <FormControl>
                            <DatePicker date={field.value} setDate={field.onChange} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
        </div>
        
        <div className="space-y-2">
          <FormLabel>Ítems</FormLabel>
          <div className="space-y-4">
            {fields.map((field, index) => (
              <div key={field.id} className="grid grid-cols-12 gap-2 items-start p-3 border rounded-md bg-muted/50">
                <FormField
                    control={form.control}
                    name={`items.${index}.productId`}
                    render={({ field: controllerField }) => (
                        <FormItem className="col-span-12 sm:col-span-6">
                             <FormLabel className="sm:hidden text-xs">Producto</FormLabel>
                            <FormControl>
                                <Combobox
                                    options={productOptions}
                                    value={controllerField.value}
                                    onChange={(value) => {
                                        controllerField.onChange(value);
                                        handleProductChange(value, index);
                                    }}
                                    placeholder="Seleccionar producto..."
                                    searchPlaceholder="Buscar producto..."
                                    emptyText={loadingProducts ? "Cargando..." : "No se encontraron productos."}
                                />
                            </FormControl>
                             <FormMessage />
                        </FormItem>
                    )}
                />
                <FormField
                  control={form.control}
                  name={`items.${index}.quantity`}
                  render={({ field }) => (
                    <FormItem className="col-span-6 sm:col-span-2">
                        <FormLabel className="sm:hidden text-xs">Cantidad</FormLabel>
                        <FormControl>
                            <Input type="number" placeholder="Cant." {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`items.${index}.unitPrice`}
                  render={({ field }) => (
                    <FormItem className="col-span-6 sm:col-span-2">
                        <FormLabel className="sm:hidden text-xs">Precio</FormLabel>
                        <FormControl>
                            <Input type="number" step="0.01" placeholder="Precio" {...field} />
                        </FormControl>
                         <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="col-span-12 sm:col-span-2 flex items-end justify-end h-full">
                    <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        onClick={() => remove(index)}
                        className="w-full sm:w-auto"
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                </div>
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => append({ productId: "", quantity: 1, unitPrice: 0 })}
            className="mt-2"
          >
            <Plus className="mr-2 h-4 w-4" />
            Añadir Ítem
          </Button>
        </div>

        <FormField
            control={form.control}
            name="paymentTerms"
            render={({ field }) => (
                <FormItem>
                <FormLabel>Condiciones de Pago (Opcional)</FormLabel>
                <FormControl>
                    <Input placeholder="Ej: 50% anticipo, 50% a 15 días" {...field} />
                </FormControl>
                <FormMessage />
                </FormItem>
            )}
        />
        
        <div className="grid grid-cols-2 gap-4">
            <FormField
                control={form.control}
                name="dueDate"
                render={({ field }) => (
                    <FormItem className="flex flex-col">
                        <FormLabel>Fecha de Vencimiento (Opcional)</FormLabel>
                        <FormControl>
                            <DatePicker date={field.value} setDate={field.onChange} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="validUntil"
                render={({ field }) => (
                    <FormItem className="flex flex-col">
                        <FormLabel>Válido Hasta (Opcional)</FormLabel>
                        <FormControl>
                            <DatePicker date={field.value} setDate={field.onChange} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
        </div>

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notas Adicionales (Opcional)</FormLabel>
              <FormControl>
                <Textarea placeholder="Ej: Entregar por la mañana." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando Factura Proforma...' : 'Guardar Factura Proforma'}
        </Button>
      </form>
    </Form>
  );
}
