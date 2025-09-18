
"use client";

import { z } from "zod";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import React, { useState, useEffect, useMemo } from "react";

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
import { Loader2, Warehouse, Search, Filter } from "lucide-react";
import { DatePicker } from "@/components/ui/date-picker";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";
import { useWarehouses } from "@/hooks/use-warehouses";
import { useProducts } from "@/hooks/use-products";
import { useSupplies } from "@/hooks/use-supplies";
import { ScrollArea } from "@/components/ui/scroll-area";
import Image from "next/image";
import { InventoryAdjustmentFormValues } from "@/hooks/use-inventory-adjustments";

export const adjustmentSchema = z.object({
  warehouseId: z.string().min(1, "Debes seleccionar un almacén."),
  date: z.date({ required_error: "La fecha es obligatoria." }),
  notes: z.string().optional(),
  items: z.array(z.object({
    itemId: z.string(),
    itemType: z.enum(["product", "supply"]),
    itemName: z.string(),
    countedQuantity: z.coerce.number().min(0, "La cantidad no puede ser negativa."),
  })),
});

interface InventoryAdjustmentFormProps {
  onSubmit: (values: InventoryAdjustmentFormValues) => void;
  isSaving?: boolean;
  preselectedWarehouseId?: string;
}

interface StockableItem {
    id: string;
    name: string;
    type: 'product' | 'supply';
    imageUrl?: string;
    currentStock: number;
}

export function InventoryAdjustmentForm({ onSubmit, isSaving, preselectedWarehouseId }: InventoryAdjustmentFormProps) {
  const { warehouses, loading: loadingWarehouses } = useWarehouses();
  const { products, loading: loadingProducts } = useProducts();
  const { supplies, loading: loadingSupplies } = useSupplies();

  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>(preselectedWarehouseId || "");
  const [searchTerm, setSearchTerm] = useState("");

  const form = useForm<InventoryAdjustmentFormValues>({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: {
      date: new Date(),
      items: [],
      notes: "",
      warehouseId: preselectedWarehouseId || "",
    },
  });
  
  const { fields, replace } = useFieldArray({
    control: form.control,
    name: "items"
  });
  
  useEffect(() => {
    if (preselectedWarehouseId) {
      form.setValue("warehouseId", preselectedWarehouseId);
    }
  }, [preselectedWarehouseId, form]);

  const warehouseOptions: ComboboxOption[] = warehouses.map(w => ({ value: w.id, label: w.name }));
  
  const allStockableItems: StockableItem[] = useMemo(() => {
    if (loadingProducts || loadingSupplies || !selectedWarehouseId) return [];
    
    const warehouseStockItems = new Map<string, StockableItem>();

    const processItems = (items: (typeof products | typeof supplies), type: 'product' | 'supply') => {
        items.forEach(item => {
            if (item.stockTracking) {
                const stock = (item as any).stock?.[selectedWarehouseId];
                const physicalStock = (typeof stock === 'number' ? stock : stock?.physical) || 0;
                
                // Add item if it's trackable, regardless of current stock, to allow adding new stock
                warehouseStockItems.set(item.id, {
                    id: item.id,
                    name: item.name,
                    type: type,
                    imageUrl: item.imageUrl,
                    currentStock: physicalStock,
                });
            }
        });
    }

    processItems(products, 'product');
    processItems(supplies, 'supply');
    
    return Array.from(warehouseStockItems.values()).sort((a,b) => a.name.localeCompare(b.name));

  }, [products, supplies, loadingProducts, loadingSupplies, selectedWarehouseId]);
  
  useEffect(() => {
    // When warehouse changes, repopulate the form array with items from that warehouse
    if (selectedWarehouseId) {
        const itemsForForm = allStockableItems.map(item => ({
            itemId: item.id,
            itemName: item.name,
            itemType: item.type,
            countedQuantity: item.currentStock, // Pre-fill with system stock
        }));
        replace(itemsForForm);
    } else {
        replace([]);
    }
  }, [selectedWarehouseId, allStockableItems, replace]);


  const filteredFields = useMemo(() => {
    if (!searchTerm) return fields;
    return fields.filter(field => field.itemName.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [fields, searchTerm]);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="warehouseId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Almacén a Inventariar</FormLabel>
                <FormControl>
                  <Combobox
                    options={warehouseOptions}
                    value={field.value}
                    onChange={(value) => {
                      field.onChange(value);
                      setSelectedWarehouseId(value);
                    }}
                    placeholder="Seleccionar almacén..."
                    searchPlaceholder="Buscar almacén..."
                    emptyText={loadingWarehouses ? "Cargando..." : "No hay almacenes."}
                    disabled={!!preselectedWarehouseId}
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
                <FormLabel>Fecha del Ajuste</FormLabel>
                <DatePicker date={field.value} setDate={field.onChange} />
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        
        {selectedWarehouseId && (
            <div className="space-y-4">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                        placeholder="Buscar producto o insumo..." 
                        className="pl-10"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
                <ScrollArea className="h-72 w-full rounded-md border p-4">
                    <div className="space-y-4">
                        {filteredFields.map((field, index) => {
                            const originalIndex = fields.findIndex(f => f.id === field.id);
                            return (
                                <FormField
                                    key={field.id}
                                    control={form.control}
                                    name={`items.${originalIndex}.countedQuantity`}
                                    render={({ field: inputField }) => {
                                        const itemDetails = allStockableItems.find(i => i.id === field.itemId);
                                        return (
                                        <FormItem className="grid grid-cols-12 items-center gap-4">
                                            <div className="col-span-1 hidden sm:block">
                                                <Image
                                                    alt={field.itemName}
                                                    className="aspect-square rounded-md object-cover"
                                                    height="40"
                                                    src={itemDetails?.imageUrl || `https://picsum.photos/seed/${field.itemId}/40/40`}
                                                    width="40"
                                                />
                                            </div>
                                            <FormLabel className="col-span-7 sm:col-span-6">
                                                {field.itemName}
                                                <div className="text-xs text-muted-foreground font-normal">
                                                    Stock Sistema: {itemDetails?.currentStock || 0}
                                                </div>
                                            </FormLabel>
                                            <FormControl className="col-span-5 sm:col-span-4">
                                                <Input
                                                    type="number"
                                                    placeholder="Cantidad"
                                                    {...inputField}
                                                />
                                            </FormControl>
                                        </FormItem>
                                    )}}
                                />
                            )
                        })}
                    </div>
                     {filteredFields.length === 0 && (
                        <div className="text-center text-muted-foreground py-10">
                            <p>No se encontraron ítems para el término de búsqueda.</p>
                        </div>
                     )}
                </ScrollArea>
            </div>
        )}
        
        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notas (Opcional)</FormLabel>
              <Textarea placeholder="Ej: Ajuste de fin de mes, roturas encontradas..." {...field} />
              <FormMessage />
            </FormItem>
          )}
        />
        
        <Button type="submit" disabled={isSaving || !selectedWarehouseId} className="w-full">
          {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? "Procesando Ajuste..." : "Guardar y Enviar para Aprobación"}
        </Button>
      </form>
    </Form>
  );
}
