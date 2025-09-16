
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
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Plus, Trash2, Sparkles } from "lucide-react";
import { Covenant } from "@/hooks/use-covenants";
import { usePricelists } from "@/hooks/use-pricelists";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const promotionSchema = z.object({
  type: z.literal('buy_x_get_y'),
  buyQuantity: z.coerce.number().min(1, "La cantidad de compra debe ser al menos 1."),
  getQuantity: z.coerce.number().min(1, "La cantidad de regalo debe ser al menos 1."),
});


export const covenantSchema = z.object({
  name: z.string().min(3, "El nombre es obligatorio."),
  description: z.string().optional(),
  pricelistId: z.string().optional(),
  
  defaultDocumentType: z.enum(['order', 'proforma']).default('order'),
  applyTax: z.boolean().default(true),
  taxRate: z.coerce.number().min(0).max(1).default(0.21),

  discountPercentage: z.coerce.number().min(0).max(100).optional(),
  
  promotions: z.array(promotionSchema).optional(),

  hasFreeShipping: z.boolean().default(false),
  freeShippingThreshold: z.coerce.number().min(1).optional(),
  
  aiSplitPrompt: z.string().optional(),
}).refine(data => !data.hasFreeShipping || (data.hasFreeShipping && data.freeShippingThreshold), {
    message: "Debe especificar un umbral si el envío gratis está activado.",
    path: ["freeShippingThreshold"],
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
      promotions: defaultValues.promotions ?? [],
      freeShippingThreshold: defaultValues.freeShippingThreshold ?? undefined,
      defaultDocumentType: defaultValues.defaultDocumentType ?? 'order',
      aiSplitPrompt: defaultValues.aiSplitPrompt ?? "",
    } : {
      name: "",
      description: "",
      pricelistId: "",
      applyTax: true,
      taxRate: 0.21,
      discountPercentage: undefined,
      promotions: [],
      hasFreeShipping: false,
      freeShippingThreshold: undefined,
      defaultDocumentType: 'order',
      aiSplitPrompt: "",
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "promotions",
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
                    name="defaultDocumentType"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Documento por Defecto</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="Selecciona un tipo de documento" />
                            </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                <SelectItem value="order">Nota de Pedido</SelectItem>
                                <SelectItem value="proforma">Factura Proforma</SelectItem>
                            </SelectContent>
                        </Select>
                        <FormDescription>
                            Define qué tipo de documento se generará por defecto para los clientes con este convenio.
                        </FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                 <Separator />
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
                    <h4 className="font-medium mb-2">Promociones "N+M" (Lleva-Paga)</h4>
                    <div className="space-y-4">
                        {fields.map((field, index) => (
                          <div key={field.id} className="flex items-end gap-4 p-4 border rounded-md">
                            <FormField
                                control={form.control}
                                name={`promotions.${index}.buyQuantity`}
                                render={({ field }) => (
                                    <FormItem className="flex-1">
                                    <FormLabel>Comprando (N)</FormLabel>
                                    <FormControl>
                                        <Input type="number" min="1" placeholder="Ej: 6" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name={`promotions.${index}.getQuantity`}
                                render={({ field }) => (
                                    <FormItem className="flex-1">
                                    <FormLabel>Lleva Gratis (M)</FormLabel>
                                    <FormControl>
                                        <Input type="number" min="1" placeholder="Ej: 1" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <Button type="button" variant="destructive" size="icon" onClick={() => remove(index)}>
                                <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                    </div>
                     <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-4"
                        onClick={() => append({ type: 'buy_x_get_y', buyQuantity: 0, getQuantity: 0 })}
                    >
                        <Plus className="mr-2 h-4 w-4" />
                        Añadir Promoción N+M
                    </Button>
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

        <Card>
            <CardHeader>
                <CardTitle className="font-headline flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-primary" />
                    Automatizaciones con IA
                </CardTitle>
                <CardDescription>Define comportamientos automáticos para este convenio.</CardDescription>
            </CardHeader>
            <CardContent>
                 <FormField
                    control={form.control}
                    name="aiSplitPrompt"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Instrucción por Defecto para División de Pedidos</FormLabel>
                        <FormControl>
                            <Textarea
                                placeholder="Ej: '60% proforma, 40% remito' o 'Poner los items más caros en la proforma'"
                                {...field}
                             />
                        </FormControl>
                        <FormDescription>
                            Esta instrucción se usará por defecto cuando se utilice la IA para dividir un pedido en Proforma y Remito.
                        </FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                />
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
