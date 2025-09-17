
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
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Minus, Plus, ShoppingCart, Gift } from "lucide-react";
import { usePublicData } from "@/hooks/use-public-data";
import { useToast } from "@/hooks/use-toast";
import { useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useOrderCalculator } from "@/hooks/use-order-calculator";

const orderItemSchema = z.object({
  productId: z.string(),
  productName: z.string(),
  quantity: z.coerce.number().min(0),
  unitPrice: z.coerce.number(),
});

const publicOrderSchema = z.object({
  items: z.array(orderItemSchema).min(1, "El pedido debe tener al menos un producto."),
  notes: z.string().optional(),
});

type PublicOrderFormValues = z.infer<typeof publicOrderSchema>;

interface PublicOrderFormProps {
  companyId: string;
  clientId: string;
}

export function PublicOrderForm({ companyId, clientId }: PublicOrderFormProps) {
  const { products, client, company, loading, createPublicOrder, covenant, pricelist } = usePublicData(companyId, clientId);
  const { calculateOrderCalculator } = useOrderCalculator();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<PublicOrderFormValues>({
    resolver: zodResolver(publicOrderSchema),
    defaultValues: {
      items: [],
      notes: "",
    },
  });

  const { fields, append, update, remove } = useFieldArray({
    control: form.control,
    name: "items",
    keyName: "key",
  });

  const watchItems = form.watch("items");

  const getProductPrice = (productId: string, basePrice: number) => {
    return pricelist?.prices?.[productId] ?? basePrice;
  };
  
  const handleQuantityChange = (productId: string, productName: string, basePrice: number, change: number) => {
    const itemIndex = watchItems.findIndex(item => item.productId === productId);
    const unitPrice = getProductPrice(productId, basePrice);
    
    if (itemIndex > -1) {
      const currentItem = watchItems[itemIndex];
      const newQuantity = Math.max(0, currentItem.quantity + change);
      if (newQuantity === 0) {
        const fieldIndexToRemove = fields.findIndex(field => field.productId === productId);
        if (fieldIndexToRemove > -1) {
          remove(fieldIndexToRemove);
        }
      } else {
        update(itemIndex, { ...currentItem, quantity: newQuantity });
      }
    } else if (change > 0) {
      append({ productId, productName, unitPrice, quantity: change });
    }
  };
  
  const getQuantity = (productId: string) => {
    return watchItems.find(item => item.productId === productId)?.quantity || 0;
  };

  const orderSummary = useMemo(() => {
    const validItems = watchItems.filter(item => item.quantity > 0);
    return calculateOrderCalculator(validItems, covenant);
  }, [watchItems, covenant, calculateOrderCalculator]);


  async function onSubmit(values: PublicOrderFormValues) {
    setIsSubmitting(true);
    const filteredValues = {
        ...values,
        items: values.items.filter(item => item.quantity > 0)
    };

    if (filteredValues.items.length === 0) {
        toast({
            title: "Pedido Vacío",
            description: "Por favor, añade al menos un producto a tu pedido.",
            variant: "destructive"
        });
        setIsSubmitting(false);
        return;
    }

    try {
        await createPublicOrder(filteredValues);
        toast({
            title: "¡Pedido Enviado!",
            description: "Gracias, hemos recibido tu pedido y lo procesaremos a la brevedad.",
        });
        form.reset({ items: [], notes: "" });
    } catch (error) {
        toast({
            title: "Error al enviar el pedido",
            description: "No se pudo procesar tu solicitud. Por favor, intenta de nuevo más tarde.",
            variant: "destructive"
        });
    } finally {
        setIsSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!client || !company) {
    return (
        <div className="text-center py-10">
            <h2 className="text-xl font-semibold text-destructive">Portal no válido</h2>
            <p className="text-muted-foreground">El enlace de este portal de cliente no es correcto.</p>
        </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold font-headline text-primary">{company.name}</h1>
        <p className="text-lg text-muted-foreground">Hoja de Pedido para: <span className="font-semibold text-foreground">{client.name}</span></p>
      </div>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          
          {/* Products List */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-xl font-semibold font-headline">Catálogo de Productos</h2>
             <Card>
                <CardContent className="p-0">
                    <div className="divide-y">
                        {products.map((product) => (
                            <div key={product.id} className="p-4 flex flex-col sm:flex-row justify-between items-center gap-4">
                                <div className="flex-1">
                                    <h3 className="font-semibold">{product.name}</h3>
                                    <p className="text-sm text-muted-foreground">{product.description || ''}</p>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span className="text-lg font-semibold w-24 text-right">${getProductPrice(product.id, product.price).toFixed(2)}</span>
                                    <div className="flex items-center gap-2">
                                        <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => handleQuantityChange(product.id, product.name, product.price, -1)}>
                                            <Minus className="h-4 w-4" />
                                        </Button>
                                        <Input
                                            type="number"
                                            className="h-8 w-16 text-center"
                                            value={getQuantity(product.id)}
                                            readOnly
                                        />
                                        <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => handleQuantityChange(product.id, product.name, product.price, 1)}>
                                            <Plus className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
             </Card>
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1 lg:sticky top-8 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="font-headline flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5"/>
                    Resumen del Pedido
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {orderSummary.totalItems === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Añade productos desde el catálogo para ver tu resumen aquí.
                  </p>
                ) : (
                    <div className="space-y-2">
                        {watchItems.filter(item => item.quantity > 0).map(item => {
                            const freebies = orderSummary.freeItemsByProduct[item.productId] || 0;
                            return (
                                <div key={item.productId} className="flex justify-between items-center text-sm">
                                    <div className="flex items-center gap-2">
                                        <span>{item.quantity} x {item.productName}</span>
                                        {freebies > 0 && (
                                            <span className="text-emerald-600 font-semibold text-xs flex items-center gap-1">
                                                <Gift className="h-3 w-3"/> +{freebies} de regalo
                                            </span>
                                        )}
                                    </div>
                                    <span className="font-medium">${(item.quantity * item.unitPrice).toFixed(2)}</span>
                                </div>
                            )
                        })}
                    </div>
                )}

                {orderSummary.appliedPromotions.some(p => p.type === 'free_shipping') && (
                  <>
                    <Separator />
                    <div className="flex justify-between items-center text-sm text-emerald-600 font-medium">
                      <span>✨ ¡Envío Gratis!</span>
                    </div>
                  </>
                )}


                <Separator />
                 <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Subtotal ({orderSummary.totalItems} unid.)</span>
                        <span>${orderSummary.subtotal.toFixed(2)}</span>
                    </div>
                     {orderSummary.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-600 font-medium">
                        <span >Descuento General</span>
                        <span>-${orderSummary.discountAmount.toFixed(2)}</span>
                      </div>
                    )}
                     <div className="flex justify-between">
                        <span className="text-muted-foreground">IVA ({orderSummary.taxRate * 100}%)</span>
                        <span>${orderSummary.taxAmount.toFixed(2)}</span>
                    </div>
                     <div className="flex justify-between font-bold text-base">
                        <span>Total a Pagar</span>
                        <span>${orderSummary.total.toFixed(2)}</span>
                    </div>
                     {orderSummary.totalItemsWithGift > orderSummary.totalItems && (
                        <div className="flex justify-between font-bold text-base text-primary pt-2 mt-2 border-t">
                            <span>Total de Unidades a Recibir</span>
                            <span>{orderSummary.totalItemsWithGift}</span>
                        </div>
                    )}
                </div>
              </CardContent>
              <CardFooter className="flex-col gap-4">
                <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                        <FormItem className="w-full">
                        <Textarea placeholder="Añadir notas o comentarios para el pedido (opcional)..." {...field} />
                        <FormMessage />
                        </FormItem>
                    )}
                />
                <Button type="submit" disabled={isSubmitting || orderSummary.totalItems === 0} className="w-full">
                  {isSubmitting ? <Loader2 className="animate-spin" /> : "Enviar Pedido"}
                </Button>
              </CardFooter>
            </Card>
          </div>
        </form>
      </Form>
    </div>
  );
}
