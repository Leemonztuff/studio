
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
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useClients } from "@/hooks/use-clients";
import { useProducts } from "@/hooks/use-products";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Invoice } from "@/hooks/use-invoices";


export const invoiceSchema = z.object({
  clientId: z.string().min(1, "Debes seleccionar un cliente."),
  date: z.date({ required_error: "La fecha es obligatoria." }),
  items: z.array(z.object({
    productId: z.string().min(1, "Selecciona un producto."),
    quantity: z.coerce.number().min(1, "La cantidad debe ser al menos 1."),
    unitPrice: z.coerce.number().min(0, "El precio no puede ser negativo."),
  })).min(1, "La factura debe tener al menos un ítem."),
  status: z.enum(["pending", "paid", "cancelled"]),
  paymentMethod: z.enum(["cash", "credit_card", "bank_transfer", "other"]).optional(),
  isProforma: z.boolean().default(false),
});

export type InvoiceFormValues = z.infer<typeof invoiceSchema>;

interface InvoiceFormProps {
  onSubmit: (values: InvoiceFormValues) => void;
  defaultValues?: Invoice | null;
  isSaving?: boolean;
}

export function InvoiceForm({ onSubmit, defaultValues, isSaving }: InvoiceFormProps) {
  const { clients, loading: loadingClients } = useClients();
  const { products, loading: loadingProducts } = useProducts();
  
  const form = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: defaultValues ? {
        clientId: defaultValues.clientId,
        date: defaultValues.date.toDate(),
        items: defaultValues.items,
        status: defaultValues.status,
        paymentMethod: defaultValues.paymentMethod,
        isProforma: false, // Can't edit a proforma from here
    } : {
        date: new Date(),
        items: [{ productId: "", quantity: 1, unitPrice: 0 }],
        status: "pending",
        isProforma: false,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const isProforma = form.watch("isProforma");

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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
                control={form.control}
                name="clientId"
                render={({ field }) => (
                    <FormItem>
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
                        <FormLabel className="sm:hidden text-xs">Precio Unit.</FormLabel>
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
            name="isProforma"
            render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                    <FormLabel className="text-base">
                    Generar como Factura Proforma (no oficial)
                    </FormLabel>
                    <FormDescription>
                    Las proformas no tienen valor fiscal ni numeración. Úsalas para registros internos.
                    </FormDescription>
                </div>
                <FormControl>
                    <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    />
                </FormControl>
                </FormItem>
            )}
        />


        {!isProforma && (
            <div className="grid grid-cols-2 gap-4">
                <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Estado</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="Selecciona un estado" />
                            </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                            <SelectItem value="pending">Pendiente</SelectItem>
                            <SelectItem value="paid">Pagada</SelectItem>
                            <SelectItem value="cancelled">Anulada</SelectItem>
                            </SelectContent>
                        </Select>
                        <FormMessage />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="paymentMethod"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Método de Pago</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="Selecciona un método" />
                            </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                            <SelectItem value="cash">Efectivo</SelectItem>
                            <SelectItem value="bank_transfer">Transferencia</SelectItem>
                            <SelectItem value="credit_card">Tarjeta de Crédito</SelectItem>
                            <SelectItem value="other">Otro</SelectItem>
                            </SelectContent>
                        </Select>
                        <FormMessage />
                        </FormItem>
                    )}
                />
            </div>
        )}


        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando...' : 'Guardar Documento'}
        </Button>
      </form>
    </Form>
  );
}
