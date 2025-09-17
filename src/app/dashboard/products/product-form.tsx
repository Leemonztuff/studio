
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
import { Product, useProducts } from "@/hooks/use-products";
import { useWarehouses } from "@/hooks/use-warehouses"; // NEW
import { Loader2, Plus, Trash2, BookDashed, Warehouse as WarehouseIcon } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";
import { ScrollArea } from "@/components/ui/scroll-area";
import React from 'react';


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
  stock: z.record(z.coerce.number().min(0, "El stock no puede ser negativo.")).optional(),
  
  productClass: z.enum(["final_product", "raw_material", "hybrid"]).default("final_product"),
  composition: z.array(z.object({
    productId: z.string().min(1, "Debe seleccionar un producto."),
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
  const { products: allProducts, loading: loadingProducts } = useProducts();
  const { warehouses, loading: loadingWarehouses } = useWarehouses(); // NEW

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
      productClass: defaultValues?.productClass || "final_product",
      composition: defaultValues?.composition || [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "composition",
  });

  const watchType = form.watch("type");
  const watchProductClass = form.watch("productClass");
  const watchStockTracking = form.watch("stockTracking");
  
  const componentOptions: ComboboxOption[] = React.useMemo(() => 
    allProducts
      .filter(p => p.id !== defaultValues?.id && (p.productClass === 'raw_material' || p.productClass === 'hybrid'))
      .map(p => ({ value: p.id, label: p.name })),
    [allProducts, defaultValues]
  );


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
                <Textarea placeholder="Describe brevemente el producto o servicio" {...field} value={field.value ?? ''} />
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
                  <Input type="number" step="0.01" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.valueAsNumber)} />
                </FormControl>
                 <FormDescription>El costo se calcula automáticamente para productos compuestos.</FormDescription>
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
            <FormField
                control={form.control}
                name="productClass"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Clase de Producto</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Selecciona una clase" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                        <SelectItem value="final_product">Producto Final (Receta)</SelectItem>
                        <SelectItem value="raw_material">Materia Prima</SelectItem>
                        <SelectItem value="hybrid">Híbrido (se vende y se usa en recetas)</SelectItem>
                        </SelectContent>
                    </Select>
                     <FormDescription>Define si este producto es un componente, un producto terminado, o ambos.</FormDescription>
                    <FormMessage />
                    </FormItem>
                )}
            />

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
                  {(watchStockTracking && watchProductClass !== 'final_product') && (
                      <div className="pt-4">
                        <h4 className="font-medium mb-2 text-sm">Stock por Almacén</h4>
                        <ScrollArea className="h-48 w-full rounded-md border p-4">
                          {loadingWarehouses ? <p>Cargando almacenes...</p> : 
                            warehouses.length > 0 ? (
                                <div className="space-y-4">
                                  {warehouses.map(warehouse => (
                                      <FormField
                                          key={warehouse.id}
                                          control={form.control}
                                          name={`stock.${warehouse.id}`}
                                          render={({ field }) => (
                                              <FormItem className="grid grid-cols-2 items-center gap-4">
                                                  <FormLabel>{warehouse.name}</FormLabel>
                                                  <FormControl>
                                                      <Input
                                                          type="number"
                                                          placeholder="0"
                                                          {...field}
                                                          value={field.value ?? ''}
                                                          onChange={e => field.onChange(e.target.valueAsNumber)}
                                                      />
                                                  </FormControl>
                                              </FormItem>
                                          )}
                                      />
                                  ))}
                                </div>
                            ) : (
                              <p className="text-sm text-muted-foreground text-center">No hay almacenes creados. Ve a Logística -> Almacenes para crear uno.</p>
                            )
                          }
                        </ScrollArea>
                      </div>
                  )}
                  {watchStockTracking && watchProductClass === 'final_product' && (
                    <p className="text-sm text-muted-foreground pt-2">El stock de Productos Finales es calculado automáticamente en base al stock de sus componentes y no se puede editar directamente.</p>
                  )}
              </CardContent>
            </Card>

            {watchProductClass === 'final_product' && (
                 <Card>
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <BookDashed />
                            Receta / Composición del Producto
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {fields.map((field, index) => (
                            <div key={field.id} className="grid grid-cols-12 gap-2 items-start">
                                <FormField
                                    control={form.control}
                                    name={`composition.${index}.productId`}
                                    render={({ field }) => (
                                        <FormItem className="col-span-8">
                                            <FormControl>
                                                <Combobox
                                                    options={componentOptions}
                                                    value={field.value}
                                                    onChange={field.onChange}
                                                    placeholder="Seleccionar componente..."
                                                    searchPlaceholder="Buscar materia prima..."
                                                    emptyText={loadingProducts ? "Cargando..." : "No hay materias primas."}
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
                            onClick={() => append({ productId: "", quantity: 1 })}
                        >
                            <Plus className="mr-2 h-4 w-4" />
                            Añadir Componente
                        </Button>
                    </CardContent>
                </Card>
            )}

            </>
        )}

        <FormField
          control={form.control}
          name="imageUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>URL de la Imagen (Opcional)</FormLabel>
              <FormControl>
                <Input placeholder="https://ejemplo.com/imagen.jpg" {...field} value={field.value ?? ''} />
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
