
"use client";

import { z } from "zod";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Product } from "@/hooks/use-products";
import { useSupplies } from "@/hooks/use-supplies";
import { useWarehouses } from "@/hooks/use-warehouses";
import { Loader2, Plus, Trash2, BookDashed, Warehouse as WarehouseIcon } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";
import { ScrollArea } from "@/components/ui/scroll-area";
import React from 'react';
import { Label } from "@/components/ui/label";

export const productSchema = z.object({
  name: z.string().min(2, { message: "El nombre debe tener al menos 2 caracteres." }),
  description: z.string().optional(),
  type: z.enum(["product", "service"], {
    required_error: "Debe seleccionar un tipo.",
  }),
  price: z.coerce.number().min(0, { message: "El precio debe ser un número positivo." }),
  cost: z.coerce.number().optional(),
  status: z.enum(["active", "archived"]).default("active"),
  imageUrl: z.string().url({ message: "Debe ser una URL válida." }).optional().or(z.literal('')),
  
  stockTracking: z.boolean().default(false),
  stock: z.record(z.object({
    physical: z.coerce.number().min(0, "El stock no puede ser negativo."),
    committed: z.coerce.number().min(0).default(0),
  })).optional(),
  
  composition: z.array(z.object({
    supplyId: z.string().min(1, "Debe seleccionar un insumo."),
    quantity: z.coerce.number().min(0.001, "La cantidad debe ser mayor a 0."),
  })).optional(),
});

export type ProductFormValues = z.infer<typeof productSchema>;

interface ProductFormProps {
  onSubmit: (values: ProductFormValues) => void;
  defaultValues?: Product | null;
  isSaving?: boolean;
}

export function ProductForm({ onSubmit, defaultValues, isSaving }: ProductFormProps) {
  const { supplies: allSupplies, loading: loadingSupplies } = useSupplies();
  const { warehouses, loading: loadingWarehouses } = useWarehouses();

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: defaultValues?.name || "",
      description: defaultValues?.description || "",
      type: defaultValues?.type || "product",
      price: defaultValues?.price || 0,
      cost: defaultValues?.cost ?? undefined,
      status: defaultValues?.status || "active",
      imageUrl: defaultValues?.imageUrl || "",
      stockTracking: defaultValues?.stockTracking || false,
      stock: defaultValues?.stock || {},
      composition: defaultValues?.composition || [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "composition",
  });

  const watchType = form.watch("type");
  const watchStockTracking = form.watch("stockTracking");
  
  const supplyOptions: ComboboxOption[] = React.useMemo(() => 
    allSupplies.map(s => ({ value: s.id, label: s.name })),
    [allSupplies]
  );

  const isComposition = (form.getValues('composition')?.length || 0) > 0;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre del Producto/Servicio</FormLabel>
              <FormControl>
                <Input placeholder="Ej: Crema Hidratante o Kit Facial Completo" {...field} />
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
                <Textarea placeholder="Describe brevemente el producto o servicio" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="price"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Precio de Venta</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="cost"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Costo (Opcional)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.valueAsNumber)} disabled={isComposition} />
                </FormControl>
                 <FormDescription>El costo se calcula automáticamente para productos con receta.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tipo</FormLabel>
               <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecciona un tipo" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="product">Producto Físico</SelectItem>
                  <SelectItem value="service">Servicio</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        
        {watchType === "product" && (
            <>
            <Card className="bg-muted/50">
              <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <WarehouseIcon />
                    Gestión de Inventario
                  </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                  <FormField
                      control={form.control}
                      name="stockTracking"
                      render={({ field }) => (
                          <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                              <div className="space-y-0.5">
                                  <FormLabel>Controlar Stock</FormLabel>
                                  <FormDescription>
                                      Activa para gestionar el inventario de este producto.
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
                  {watchStockTracking && (
                      <div className="pt-4">
                        <h4 className="font-medium mb-2 text-sm">Stock Físico por Almacén</h4>
                        <ScrollArea className="h-48 w-full rounded-md border p-4">
                          {loadingWarehouses ? <p>Cargando almacenes...</p> : 
                            warehouses.length > 0 ? (
                                <div className="space-y-4">
                                  {warehouses.map(warehouse => (
                                    <div key={warehouse.id} className="grid grid-cols-2 items-center gap-4">
                                      <Label htmlFor={`stock-${warehouse.id}`}>{warehouse.name}</Label>
                                      <FormField
                                          control={form.control}
                                          name={`stock.${warehouse.id}.physical`}
                                          render={({ field }) => (
                                              <FormItem>
                                                  <FormControl>
                                                      <Input
                                                          id={`stock-${warehouse.id}`}
                                                          type="number"
                                                          placeholder="0"
                                                          {...field}
                                                          value={field.value ?? ''}
                                                          onChange={e => field.onChange(e.target.valueAsNumber)}
                                                          disabled={isComposition}
                                                      />
                                                  </FormControl>
                                                  <FormMessage />
                                              </FormItem>
                                          )}
                                      />
                                    </div>
                                  ))}
                                </div>
                            ) : (
                              <p className="text-sm text-muted-foreground text-center">No hay almacenes creados. Ve a Logística -> Almacenes para crear uno.</p>
                            )
                          }
                        </ScrollArea>
                        {isComposition && (
                           <p className="text-sm text-muted-foreground pt-2">El stock de Productos con receta es calculado automáticamente y no se puede editar directamente.</p>
                        )}
                      </div>
                  )}
              </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                        <BookDashed />
                        Receta / Composición del Producto
                    </CardTitle>
                     <CardDescription>Define los insumos necesarios para fabricar una unidad de este producto.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {fields.map((field, index) => (
                        <div key={field.id} className="grid grid-cols-12 gap-2 items-start">
                            <FormField
                                control={form.control}
                                name={`composition.${index}.supplyId`}
                                render={({ field }) => (
                                    <FormItem className="col-span-8">
                                        <FormControl>
                                            <Combobox
                                                options={supplyOptions}
                                                value={field.value}
                                                onChange={field.onChange}
                                                placeholder="Seleccionar insumo..."
                                                searchPlaceholder="Buscar insumo..."
                                                emptyText={loadingSupplies ? "Cargando..." : "No hay insumos."}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name={`composition.${index}.quantity`}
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
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => append({ supplyId: "", quantity: 1 })}
                    >
                        <Plus className="mr-2 h-4 w-4" />
                        Añadir Insumo a la Receta
                    </Button>
                </CardContent>
            </Card>
            </>
        )}

        <FormField
          control={form.control}
          name="imageUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>URL de la Imagen (Opcional)</FormLabel>
              <FormControl>
                <Input placeholder="https://ejemplo.com/imagen.jpg" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando...' : 'Guardar Producto'}
        </Button>
      </form>
    </Form>
  );
}

    