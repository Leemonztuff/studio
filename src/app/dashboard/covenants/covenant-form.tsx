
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
import { Loader2 } from "lucide-react";
import { Covenant } from "@/hooks/use-covenants";
import { usePricelists } from "@/hooks/use-pricelists";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export const covenantSchema = z.object({
  name: z.string().min(3, "El nombre es obligatorio."),
  description: z.string().optional(),
  pricelistId: z.string().optional(),
  
  // Billing
  applyTax: z.boolean().default(true),
  taxRate: z.coerce.number().min(0).max(1).default(0.21),

  // Promotions
  discountPercentage: z.coerce.number().min(0).max(100).optional(),
  
  promoBuyQuantity: z.coerce.number().min(1).optional(),
  promoGetQuantity: z.coerce.number().min(1).optional(),

  hasFreeShipping: z.boolean().default(false),
  freeShippingThreshold: z.coerce.number().min(1).optional(),
}).refine(data => !data.hasFreeShipping || (data.hasFreeShipping && data.freeShippingThreshold), {
    message: "Debe especificar un umbral si el envío gratis está activado.",
    path: ["freeShippingThreshold"],
}).refine(data => (!data.promoBuyQuantity && !data.promoGetQuantity) || (data.promoBuyQuantity && data.promoGetQuantity), {
    message: "Debe completar la cantidad de compra y de regalo para la promoción.",
    path: ["promoGetQuantity"],
});

export type CovenantFormValues = z.infer<typeof covenantSchema>;

interface CovenantFormProps {
  onSubmit: (values: CovenantFormValues) => void;
  defaultValues?: Covenant | null;
  isSaving?: boolean;
}

export function CovenantForm({ onSubmit, defaultValues, isSaving }: CovenantFormProps) {
  const { pricelists, loading: loadingPricelists } = usePricelists();
  
  const form = useForm<CovenantFormValues>({
    resolver: zodResolver(covenantSchema),
    defaultValues: defaultValues ? {
      ...defaultValues,
      taxRate: defaultValues.taxRate ?? 0.21,
      applyTax: defaultValues.applyTax ?? true,
      hasFreeShipping: defaultValues.hasFreeShipping ?? false,
      discountPercentage: defaultValues.discountPercentage ?? undefined,
      promoBuyQuantity: defaultValues.promoBuyQuantity ?? undefined,
      promoGetQuantity: defaultValues.promoGetQuantity ?? undefined,
      freeShippingThreshold: defaultValues.freeShippingThreshold ?? undefined,
    } : {
      name: "",
      description: "",
      pricelistId: "",
      applyTax: true,
      taxRate: 0.21,
      discountPercentage: undefined,
      promoBuyQuantity: undefined,
      promoGetQuantity: undefined,
      hasFreeShipping: false,
      freeShippingThreshold: undefined,
    },
  });

  const pricelistOptions: ComboboxOption[] = pricelists.map(p => ({
    value: p.id,
    label: p.name,
  }));

  const watchHasFreeShipping = form.watch("hasFreeShipping");

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
            <CardHeader>
                <CardTitle className="text-lg font-headline">Información General</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Nombre del Convenio</FormLabel>
                    <FormControl>
                        <Input placeholder="Ej: Convenio Mayorista" {...field} />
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
                        <Textarea placeholder="Describe las condiciones principales de este convenio..." {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />

                <FormField
                control={form.control}
                name="pricelistId"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Lista de Precios Asociada</FormLabel>
                    <FormControl>
                        <Combobox
                            options={pricelistOptions}
                            value={field.value}
                            onChange={field.onChange}
                            placeholder="Seleccionar lista de precios..."
                            searchPlaceholder="Buscar lista..."
                            emptyText={loadingPricelists ? "Cargando..." : "No se encontraron listas."}
                        />
                    </FormControl>
                    <FormDescription>Asigna una lista de precios específica a este convenio. Si no se selecciona ninguna, se usarán los precios base de los productos.</FormDescription>
                    <FormMessage />
                    </FormItem>
                )}
                />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle className="text-lg font-headline">Configuración de Facturación</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                 <FormField
                    control={form.control}
                    name="applyTax"
                    render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                        <div className="space-y-0.5">
                            <FormLabel>Aplicar IVA</FormLabel>
                            <FormDescription>
                            Define si las transacciones de este convenio deben calcular IVA.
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
                {form.watch("applyTax") && (
                    <FormField
                        control={form.control}
                        name="taxRate"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Porcentaje de IVA</FormLabel>
                            <FormControl>
                                <Input type="number" step="0.01" placeholder="0.21" {...field} />
                            </FormControl>
                            <FormDescription>Valor decimal. Por ejemplo, 0.21 para 21%.</FormDescription>
                            <FormMessage />
                            </FormItem>
                        )}
                    />
                )}
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle className="text-lg font-headline">Promociones y Descuentos</CardTitle>
                <CardDescription>Configura las reglas de promoción para este convenio.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                 <div>
                    <h4 className="font-medium mb-2">Descuento General</h4>
                    <FormField
                        control={form.control}
                        name="discountPercentage"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Porcentaje de Descuento (%)</FormLabel>
                            <FormControl>
                                <Input type="number" min="0" max="100" placeholder="Ej: 10" {...field} value={field.value ?? ''} />
                            </FormControl>
                            <FormDescription>Aplica un descuento sobre el subtotal del pedido.</FormDescription>
                            <FormMessage />
                            </FormItem>
                        )}
                    />
                 </div>
                <Separator />
                <div>
                    <h4 className="font-medium mb-2">Promoción "N+M" (Lleva-Paga)</h4>
                    <div className="grid grid-cols-2 gap-4">
                        <FormField
                            control={form.control}
                            name="promoBuyQuantity"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Comprando (N)</FormLabel>
                                <FormControl>
                                    <Input type="number" min="1" placeholder="Ej: 6" {...field} value={field.value ?? ''} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="promoGetQuantity"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Lleva Gratis (M)</FormLabel>
                                <FormControl>
                                    <Input type="number" min="1" placeholder="Ej: 1" {...field} value={field.value ?? ''} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                </div>
                 <Separator />
                 <div>
                    <h4 className="font-medium mb-2">Envío Gratis</h4>
                    <FormField
                        control={form.control}
                        name="hasFreeShipping"
                        render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                            <div className="space-y-0.5">
                                <FormLabel>Habilitar Envío Gratis</FormLabel>
                                <FormDescription>
                                Activa para ofrecer envío gratuito bajo ciertas condiciones.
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
                    {watchHasFreeShipping && (
                        <FormField
                            control={form.control}
                            name="freeShippingThreshold"
                            render={({ field }) => (
                                <FormItem className="mt-4">
                                <FormLabel>Umbral para Envío Gratis (unidades)</FormLabel>
                                <FormControl>
                                    <Input type="number" min="1" placeholder="Ej: 12" {...field} value={field.value ?? ''} />
                                </FormControl>
                                <FormDescription>Cantidad total de unidades en el pedido para activar el envío gratis.</FormDescription>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                    )}
                 </div>
            </CardContent>
        </Card>

        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando Convenio...' : 'Guardar Convenio'}
        </Button>
      </form>
    </Form>
  );
}
