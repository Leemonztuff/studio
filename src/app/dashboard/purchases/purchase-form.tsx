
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
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useSuppliers } from "@/hooks/use-suppliers";
import { useProducts } from "@/hooks/use-products";
import { useWarehouses } from "@/hooks/use-warehouses";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Purchase } from "@/hooks/use-purchases";

export const purchaseSchema = z.object({
  supplierId: z.string().min(1, "Debes seleccionar un proveedor."),
  warehouseId: z.string().min(1, "Debes seleccionar un almacén de destino."),
  date: z.date({ required_error: "La fecha es obligatoria." }),
  items: z.array(z.object({
    productId: z.string().min(1, "Selecciona un producto."),
    quantity: z.coerce.number().min(1, "La cantidad debe ser al menos 1."),
    unitCost: z.coerce.number().min(0, "El costo no puede ser negativo."),
  })).min(1, "La compra debe tener al menos un ítem."),
  status: z.enum(["pending", "received", "cancelled"]),
});

export type PurchaseFormValues = z.infer<typeof purchaseSchema>;

interface PurchaseFormProps {
  onSubmit: (values: PurchaseFormValues) => void;
  defaultValues?: Purchase | null;
  isSaving?: boolean;
}

export function PurchaseForm({ onSubmit, defaultValues, isSaving }: PurchaseFormProps) {
  const { suppliers, loading: loadingSuppliers } = useSuppliers();
  const { products, loading: loadingProducts } = useProducts();
  const { warehouses, loading: loadingWarehouses } = useWarehouses();
  
  const form = useForm<PurchaseFormValues>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: defaultValues ? {
        ...defaultValues,
        date: defaultValues.date.toDate(),
    } : {
        date: new Date(),
        items: [{ productId: "", quantity: 1, unitCost: 0 }],
        status: "pending",
        warehouseId: warehouses.find(w => w.isDefault)?.id || "",
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const supplierOptions: ComboboxOption[] = suppliers.map(supplier => ({ value: supplier.id, label: supplier.name }));
  const productOptions: ComboboxOption[] = products.filter(p => p.type === 'product').map(product => ({ value: product.id, label: product.name }));
  const warehouseOptions: ComboboxOption[] = warehouses.map(w => ({ value: w.id, label: w.name }));

  const handleProductChange = (productId: string, index: number) => {
    const product = products.find(p => p.id === productId);
    if (product) {
        form.setValue(`items.${index}.unitCost`, product.cost || 0);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
                control={form.control}
                name="supplierId"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Proveedor</FormLabel>
                        <FormControl>
                            <Combobox
                                options={supplierOptions}
                                value={field.value}
                                onChange={field.onChange}
                                placeholder="Seleccionar proveedor..."
                                searchPlaceholder="Buscar proveedor..."
                                emptyText={loadingSuppliers ? "Cargando..." : "No se encontraron proveedores."}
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
                        <FormLabel>Fecha de la Compra</FormLabel>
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
                        <FormItem className="col-span-12 md:col-span-6">
                            <FormLabel className="md:hidden text-xs">Producto</FormLabel>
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
                    <FormItem className="col-span-4 md:col-span-2">
                         <FormLabel className="md:hidden text-xs">Cantidad</FormLabel>
                        <FormControl>
                            <Input type="number" placeholder="Cant." {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`items.${index}.unitCost`}
                  render={({ field }) => (
                    <FormItem className="col-span-4 md:col-span-2">
                        <FormLabel className="md:hidden text-xs">Costo Unit.</FormLabel>
                        <FormControl>
                            <Input type="number" step="0.01" placeholder="Costo" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                  )}
                />
                 <div className="col-span-4 md:col-span-2 flex items-center justify-end h-full">
                    <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        onClick={() => remove(index)}
                        className="w-full sm:w-auto h-10 w-10 mt-4 md:mt-0"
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
            onClick={() => append({ productId: "", quantity: 1, unitCost: 0 })}
            className="mt-2"
          >
            <Plus className="mr-2 h-4 w-4" />
            Añadir Ítem
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-4">
             <FormField
                control={form.control}
                name="warehouseId"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Almacén de Destino</FormLabel>
                        <FormControl>
                           <Combobox
                                options={warehouseOptions}
                                value={field.value}
                                onChange={field.onChange}
                                placeholder="Seleccionar almacén..."
                                searchPlaceholder="Buscar almacén..."
                                emptyText={loadingWarehouses ? "Cargando..." : "No hay almacenes creados."}
                            />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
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
                        <SelectItem value="received">Recibida</SelectItem>
                        <SelectItem value="cancelled">Anulada</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
            />
        </div>

        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando...' : 'Guardar Compra'}
        </Button>
      </form>
    </Form>
  );
}
