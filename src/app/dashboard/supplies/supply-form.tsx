
"use client";

import { z } from "zod";
import { useForm } from "react-hook-form";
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
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Supply } from "@/hooks/use-supplies";
import { useWarehouses } from "@/hooks/use-warehouses";
import { Loader2, Warehouse as WarehouseIcon } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";

export const supplySchema = z.object({
  name: z.string().min(2, { message: "El nombre debe tener al menos 2 caracteres." }),
  description: z.string().optional(),
  cost: z.coerce.number().min(0, "El costo debe ser un número positivo.").optional(),
  imageUrl: z.string().url({ message: "Debe ser una URL válida." }).optional().or(z.literal('')),
  stockTracking: z.boolean().default(false),
  stock: z.record(z.coerce.number().min(0, "El stock no puede ser negativo.")).optional(),
});

export type SupplyFormValues = z.infer<typeof supplySchema>;

interface SupplyFormProps {
  onSubmit: (values: SupplyFormValues) => void;
  defaultValues?: Supply | null;
  isSaving?: boolean;
}

export function SupplyForm({ onSubmit, defaultValues, isSaving }: SupplyFormProps) {
  const { warehouses, loading: loadingWarehouses } = useWarehouses();

  const form = useForm<SupplyFormValues>({
    resolver: zodResolver(supplySchema),
    defaultValues: {
      name: defaultValues?.name || "",
      description: defaultValues?.description || "",
      cost: defaultValues?.cost ?? undefined,
      imageUrl: defaultValues?.imageUrl || "",
      stockTracking: defaultValues?.stockTracking || false,
      stock: defaultValues?.stock || {},
    },
  });

  const watchStockTracking = form.watch("stockTracking");

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre del Insumo</FormLabel>
              <FormControl>
                <Input placeholder="Ej: Pote de vidrio 50ml" {...field} />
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
                <Textarea placeholder="Describe brevemente el insumo" {...field} value={field.value ?? ''} />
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
              <FormLabel>Costo de Compra</FormLabel>
              <FormControl>
                <Input type="number" step="0.01" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.valueAsNumber)} />
              </FormControl>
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
                                  Activa para gestionar el inventario de este insumo.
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
          </CardContent>
        </Card>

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
          {isSaving ? 'Guardando...' : 'Guardar Insumo'}
        </Button>
      </form>
    </Form>
  );
}
