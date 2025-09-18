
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
import { Loader2 } from "lucide-react";
import { usePublicInventory } from "@/hooks/use-public-inventory";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";


const itemSchema = z.object({
  itemId: z.string(),
  itemName: z.string(),
  itemType: z.enum(["product", "supply"]),
  countedQuantity: z.coerce.number().min(0, "La cantidad no puede ser negativa."),
  systemStock: z.number(),
});

const countSchema = z.object({
  items: z.array(itemSchema),
  notes: z.string().optional(),
});

type CountFormValues = z.infer<typeof countSchema>;

interface PublicInventoryCountFormProps {
  companyId: string;
  warehouseId: string;
}

export function PublicInventoryCountForm({ companyId, warehouseId }: PublicInventoryCountFormProps) {
  const { company, warehouse, products, supplies, loading, submitInventoryCount } = usePublicInventory(companyId, warehouseId);
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const allItems = [...products, ...supplies];

  const form = useForm<CountFormValues>({
    resolver: zodResolver(countSchema),
    defaultValues: {
      items: [],
      notes: "",
    },
  });
  
  const { fields, replace } = useFieldArray({
    control: form.control,
    name: "items"
  });

  useEffect(() => {
    if (!loading && allItems.length > 0) {
      const itemsForForm = allItems.map(item => ({
        itemId: item.id,
        itemName: item.name,
        itemType: item.type,
        countedQuantity: item.currentStock,
        systemStock: item.currentStock,
      }));
      replace(itemsForForm);
    }
  }, [loading, allItems, replace]);
  
  const watchedItems = form.watch("items");

  const productFields = fields.filter(field => form.getValues(`items.${fields.indexOf(field)}.itemType`) === 'product');
  const supplyFields = fields.filter(field => form.getValues(`items.${fields.indexOf(field)}.itemType`) === 'supply');


  async function onSubmit(values: CountFormValues) {
    setIsSubmitting(true);
    try {
        const success = await submitInventoryCount(values);
        if (success) {
             toast({
                title: "¡Conteo Enviado!",
                description: "Gracias, tu conteo ha sido registrado para su aprobación.",
            });
        }
    } catch (error: any) {
        toast({
            title: "Error al enviar el conteo",
            description: error.message || "No se pudo procesar tu solicitud. Por favor, intenta de nuevo más tarde.",
            variant: "destructive"
        });
    } finally {
        setIsSubmitting(false);
    }
  }

  const renderItemList = (itemsToRender: typeof fields) => (
     <ScrollArea className="h-96 w-full pr-4">
        <div className="space-y-4">
            {itemsToRender.map((field) => {
               const originalIndex = fields.findIndex(f => f.id === field.id);
               if (originalIndex === -1) return null;

               const watchedItem = watchedItems[originalIndex];
               const difference = watchedItem.countedQuantity - watchedItem.systemStock;
               return (
               <div key={field.id}>
                 <div className="grid grid-cols-12 items-center gap-x-4 gap-y-2">
                    <FormLabel className="col-span-12 sm:col-span-5 text-base">{field.itemName}</FormLabel>
                    <div className="col-span-4 sm:col-span-2 text-center">
                        <p className="text-sm text-muted-foreground">Sistema</p>
                        <p className="font-bold text-lg">{watchedItem.systemStock}</p>
                    </div>
                    <div className="col-span-4 sm:col-span-3">
                         <FormField
                            control={form.control}
                            name={`items.${originalIndex}.countedQuantity`}
                            render={({ field: inputField }) => (
                                <FormItem>
                                    <FormLabel className="text-center block text-sm">Contado</FormLabel>
                                    <FormControl>
                                        <Input
                                            type="number"
                                            pattern="\d*"
                                            placeholder="Cantidad"
                                            className="text-center h-12 text-lg font-bold"
                                            {...inputField}
                                        />
                                    </FormControl>
                                </FormItem>
                            )}
                        />
                    </div>
                     <div className="col-span-4 sm:col-span-2 text-center">
                        <p className="text-sm text-muted-foreground">Diferencia</p>
                        <p className={`font-bold text-lg ${difference > 0 ? 'text-emerald-600' : difference < 0 ? 'text-destructive' : ''}`}>
                            {difference > 0 ? `+${difference}` : difference}
                        </p>
                    </div>
                </div>
                <Separator className="mt-4"/>
               </div>
               )
            })}
        </div>
    </ScrollArea>
  );

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-4">Cargando planilla de inventario...</p>
      </div>
    );
  }

  if (!company || !warehouse) {
    return (
        <div className="text-center py-10">
            <h2 className="text-xl font-semibold text-destructive">Enlace no válido</h2>
            <p className="text-muted-foreground">El enlace para el conteo de inventario no es correcto o ha expirado.</p>
        </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold font-headline text-primary">{company.name}</h1>
        <p className="text-lg text-muted-foreground">Planilla de Conteo de Stock: <span className="font-semibold text-foreground">{warehouse.name}</span></p>
      </div>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <Tabs defaultValue="products">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="products">Productos Terminados</TabsTrigger>
                    <TabsTrigger value="supplies">Insumos y Materias Primas</TabsTrigger>
                </TabsList>
                <TabsContent value="products">
                     <Card>
                        <CardHeader>
                            <CardTitle>Listado de Productos</CardTitle>
                            <CardDescription>Verifica el stock del sistema e ingresa la cantidad física contada.</CardDescription>
                        </CardHeader>
                        <CardContent>
                           {renderItemList(productFields)}
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="supplies">
                    <Card>
                        <CardHeader>
                            <CardTitle>Listado de Insumos</CardTitle>
                            <CardDescription>Verifica el stock del sistema e ingresa la cantidad física contada.</CardDescription>
                        </CardHeader>
                        <CardContent>
                           {renderItemList(supplyFields)}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
           
           <Card>
              <CardHeader>
                <CardTitle>Finalizar Conteo</CardTitle>
              </CardHeader>
              <CardContent>
                 <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                        <FormItem className="w-full">
                        <FormLabel>Notas u Observaciones (Opcional)</FormLabel>
                        <Textarea placeholder="Añadir notas sobre roturas, ítems no encontrados, etc..." {...field} />
                        <FormMessage />
                        </FormItem>
                    )}
                />
              </CardContent>
              <CardFooter>
                 <Button type="submit" disabled={isSubmitting} className="w-full h-12 text-lg">
                  {isSubmitting ? <Loader2 className="animate-spin" /> : "Enviar Conteo para Aprobación"}
                </Button>
              </CardFooter>
           </Card>
        </form>
      </Form>
    </div>
  );
}
