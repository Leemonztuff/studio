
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
import { useSuppliers } from "@/hooks/use-suppliers";
import { useProducts } from "@/hooks/use-products";
import { useSupplies } from "@/hooks/use-supplies";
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
import React from "react";
import { useToast } from "@/hooks/use-toast";
import { useTreasuryAccounts } from "@/hooks/use-treasury-accounts";

export const purchaseSchema = z.object({
  supplierId: z.string().min(1, "Debes seleccionar un proveedor."),
  warehouseId: z.string().min(1, "Debes seleccionar un almacén de destino."),
  treasuryAccountId: z.string().min(1, "Debes seleccionar una cuenta de origen."),
  date: z.date({ required_error: "La fecha es obligatoria." }),
  items: z.array(z.object({
    itemId: z.string().min(1, "Selecciona un ítem."),
    itemType: z.enum(["product", "supply"]),
    quantity: z.coerce.number().min(1, "La cantidad debe ser al menos 1."),
    unitCost: z.coerce.number().min(0, "El costo no puede ser negativo."),
  })).min(1, "La compra debe tener al menos un ítem."),
  status: z.enum(["pending", "received", "cancelled"]),
  notes: z.string().optional(),
});

export type PurchaseFormValues = z.infer<typeof purchaseSchema>;

interface PurchaseFormProps {
  onSubmit: (values: PurchaseFormValues) => void;
  defaultValues?: Purchase | null;
  isSaving?: boolean;
}

export function PurchaseForm({ onSubmit, defaultValues, isSaving }: PurchaseFormProps) {
  const { suppliers, addSupplier, loading: loadingSuppliers } = useSuppliers();
  const { products, loading: loadingProducts } = useProducts();
  const { supplies, loading: loadingSuppliesItems } = useSupplies();
  const { warehouses, addWarehouse, loading: loadingWarehouses } = useWarehouses();
  const { accounts, loading: loadingAccounts } = useTreasuryAccounts();
  const { toast } = useToast();
  
  const form = useForm<PurchaseFormValues>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: defaultValues ? {
        ...defaultValues,
        notes: defaultValues.notes || "",
        date: defaultValues.date.toDate(),
    } : {
        date: new Date(),
        items: [{ itemId: "", itemType: 'supply', quantity: 1, unitCost: 0 }],
        status: "pending",
        warehouseId: warehouses.find(w => w.isDefault)?.id || "",
        treasuryAccountId: accounts.find(a => a.isDefault)?.id || "",
        notes: "",
    },
  });
  
  // Effect to set default values once data is loaded
  React.useEffect(() => {
    if (!defaultValues && !loadingWarehouses && !loadingAccounts) {
      form.reset({
        date: new Date(),
        items: [{ itemId: "", itemType: 'supply', quantity: 1, unitCost: 0 }],
        status: "pending",
        warehouseId: warehouses.find(w => w.isDefault)?.id || "",
        treasuryAccountId: accounts.find(a => a.isDefault)?.id || "",
        notes: "",
        supplierId: "",
      });
    }
  }, [loadingWarehouses, loadingAccounts, warehouses, accounts, form, defaultValues]);


  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const supplierOptions: ComboboxOption[] = suppliers.map(supplier => ({ value: supplier.id, label: supplier.name }));
  
  const allItemsOptions: ComboboxOption[] = React.useMemo(() => [
      ...supplies.map(s => ({ value: s.id, label: `[Insumo] ${s.name}`})),
      ...products.map(p => ({ value: p.id, label: `[Producto] ${p.name}`})),
  ], [supplies, products]);

  const warehouseOptions: ComboboxOption[] = warehouses.map(w => ({ value: w.id, label: w.name }));
  const accountOptions: ComboboxOption[] = accounts.map(acc => ({ value: acc.id, label: acc.name }));


  const setItemTypeAndCost = (value: string, index: number) => {
      const supply = supplies.find(s => s.id === value);
      if (supply) {
        form.setValue(`items.${index}.itemType`, 'supply');
        form.setValue(`items.${index}.unitCost`, supply.cost || 0);
        return;
      }
      const product = products.find(p => p.id === value);
      if (product) {
        form.setValue(`items.${index}.itemType`, 'product');
        form.setValue(`items.${index}.unitCost`, product.cost || 0);
      }
  }

  const handleAddNewSupplier = async (supplierName: string) => {
    try {
        await addSupplier({ name: supplierName });
        toast({ title: "Proveedor creado", description: `Se ha añadido a: ${supplierName}`});
    } catch (e) {
        toast({ title: "Error", description: "No se pudo crear el proveedor.", variant: "destructive"});
    }
  }
  
  const handleAddNewWarehouse = async (warehouseName: string) => {
    try {
        await addWarehouse({ name: warehouseName, isDefault: false });
        toast({ title: "Almacén creado", description: `Se ha añadido el almacén: ${warehouseName}`});
    } catch (e) {
        toast({ title: "Error", description: "No se pudo crear el nuevo almacén.", variant: "destructive"});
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
                                onAddNew={handleAddNewSupplier}
                                addNewLabel="Añadir proveedor"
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
                    name={`items.${index}.itemId`}
                    render={({ field: controllerField }) => (
                        <FormItem className="col-span-12 md:col-span-6">
                            <FormLabel className="md:hidden text-xs">Ítem</FormLabel>
                            <FormControl>
                                <Combobox
                                    options={allItemsOptions}
                                    value={controllerField.value}
                                    onChange={(value) => {
                                        controllerField.onChange(value);
                                        setItemTypeAndCost(value, index);
                                    }}
                                    placeholder="Seleccionar producto o insumo..."
                                    searchPlaceholder="Buscar ítem..."
                                    emptyText={loadingProducts || loadingSuppliesItems ? "Cargando..." : "No hay ítems."}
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
            onClick={() => append({ itemId: "", itemType: "supply", quantity: 1, unitCost: 0 })}
            className="mt-2"
          >
            <Plus className="mr-2 h-4 w-4" />
            Añadir Ítem
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                                emptyText={loadingWarehouses ? "Cargando..." : "No hay almacenes creados. Puedes crear uno."}
                                onAddNew={handleAddNewWarehouse}
                                addNewLabel="Añadir almacén"
                            />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="treasuryAccountId"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Cuenta de Origen del Pago</FormLabel>
                        <FormControl>
                           <Combobox
                                options={accountOptions}
                                value={field.value}
                                onChange={field.onChange}
                                placeholder="Seleccionar cuenta..."
                                searchPlaceholder="Buscar cuenta..."
                                emptyText={loadingAccounts ? "Cargando..." : "No hay cuentas de tesorería."}
                            />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
        </div>
        
        <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
                <FormItem>
                <FormLabel>Estado de la Compra</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                    <SelectTrigger>
                        <SelectValue placeholder="Selecciona un estado" />
                    </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                    <SelectItem value="pending">Pendiente de Recibir</SelectItem>
                    <SelectItem value="received">Recibida</SelectItem>
                    <SelectItem value="cancelled">Anulada</SelectItem>
                    </SelectContent>
                </Select>
                <FormMessage />
                </FormItem>
            )}
        />


        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notas Adicionales (Opcional)</FormLabel>
              <FormControl>
                <Textarea placeholder="Ej: Factura Nro 1234, fecha de entrega estimada..." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />


        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando...' : 'Guardar Compra'}
        </Button>
      </form>
    </Form>
  );
}

    

    