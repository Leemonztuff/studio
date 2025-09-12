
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon, Loader2, PlusCircle, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, add } from "date-fns";
import { useClients } from "@/hooks/use-clients";
import { useProducts } from "@/hooks/use-products";
import { Quote } from "@/hooks/use-quotes";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useEffect } from "react";
import { Combobox } from "@/components/ui/combobox";

export const quoteSchema = z.object({
  clientId: z.string().min(1, "Debe seleccionar un cliente."),
  clientName: z.string(),
  date: z.date({ required_error: "La fecha es obligatoria." }),
  validUntil: z.date({ required_error: "La fecha de validez es obligatoria." }),
  status: z.enum(["draft", "sent", "accepted", "rejected"], {
    required_error: "Debe seleccionar un estado.",
  }),
  items: z.array(z.object({
      productId: z.string().min(1, "Debe seleccionar un producto."),
      quantity: z.coerce.number().min(1, "La cantidad debe ser al menos 1."),
      unitPrice: z.coerce.number().optional(),
      productName: z.string().optional(),
  })).min(1, "Debe añadir al menos un producto."),
  notes: z.string().optional(),
});

export type QuoteFormValues = Omit<z.infer<typeof quoteSchema>, 'clientName'>;

interface QuoteFormProps {
  onSubmit: (values: QuoteFormValues) => void;
  defaultValues?: Quote | null;
  isSaving?: boolean;
}

export function QuoteForm({ onSubmit, defaultValues, isSaving }: QuoteFormProps) {
  const { clients } = useClients();
  const { products } = useProducts();

  const form = useForm<z.infer<typeof quoteSchema>>({
    resolver: zodResolver(quoteSchema),
    defaultValues: {
      clientId: defaultValues?.clientId || "",
      clientName: defaultValues?.clientName || "",
      date: defaultValues?.date ? defaultValues.date : new Date(),
      validUntil: defaultValues?.validUntil ? defaultValues.validUntil : add(new Date(), { days: 15 }),
      status: defaultValues?.status || "draft",
      items: defaultValues?.items.map(item => ({...item, unitPrice: item.unitPrice || 0})) || [],
      notes: defaultValues?.notes || "",
    },
  });

  const { fields, append, remove, update } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const watchItems = form.watch("items");
  const subtotal = watchItems.reduce((acc, item) => acc + ((item.quantity || 0) * (item.unitPrice || 0)), 0);

  const handleAddProduct = () => {
    append({ 
        productId: '', 
        quantity: 1, 
        unitPrice: 0,
        productName: ''
    });
  }

  const handleProductChange = (index: number, productId: string) => {
    const product = products.find(p => p.id === productId);
    if(product) {
        update(index, {
            ...fields[index],
            productId: product.id,
            productName: product.name,
            unitPrice: product.price
        })
    }
  }

  const handleClientChange = (clientId: string) => {
    const client = clients.find(c => c.id === clientId);
    if (client) {
      form.setValue('clientId', client.id, { shouldValidate: true });
      form.setValue('clientName', client.name);
    } else {
      form.setValue('clientId', '', { shouldValidate: true });
      form.setValue('clientName', '');
    }
  }

  useEffect(() => {
    if (defaultValues?.clientId && clients.length > 0) {
      const client = clients.find(c => c.id === defaultValues.clientId);
      if (client) {
        form.setValue('clientName', client.name);
      }
    }
  }, [defaultValues, clients, form]);

  const internalOnSubmit = (data: z.infer<typeof quoteSchema>) => {
    const { clientName, ...submissionData } = data;
    const finalItems = submissionData.items.map(({ productName, unitPrice, ...rest }) => rest);
    onSubmit({ ...submissionData, items: finalItems as any });
  }
  
  const clientOptions = clients.map(client => ({ value: client.id, label: client.name }));
  const productOptions = products.map(product => ({ value: product.id, label: product.name }));

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(internalOnSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
                control={form.control}
                name="clientId"
                render={({ field }) => (
                <FormItem className="flex flex-col">
                    <FormLabel>Cliente</FormLabel>
                    <FormControl>
                        <Combobox
                        options={clientOptions}
                        value={field.value}
                        onChange={handleClientChange}
                        placeholder="Selecciona un cliente"
                        searchPlaceholder="Buscar cliente..."
                        emptyText="No se encontraron clientes."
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
                        <SelectItem value="draft">Borrador</SelectItem>
                        <SelectItem value="sent">Enviado</SelectItem>
                        <SelectItem value="accepted">Aceptado</SelectItem>
                        <SelectItem value="rejected">Rechazado</SelectItem>
                    </SelectContent>
                    </Select>
                    <FormMessage />
                </FormItem>
                )}
            />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Fecha del Presupuesto</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-full pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value ? format(field.value, "PPP", { weekStartsOn: 1}) : <span>Elige una fecha</span>}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />
           <FormField
            control={form.control}
            name="validUntil"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Válido Hasta</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-full pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value ? format(field.value, "PPP", { weekStartsOn: 1}) : <span>Elige una fecha</span>}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="space-y-2">
            <h3 className="text-sm font-medium">Items del Presupuesto</h3>
            <div className="border rounded-md">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className="w-[50%]">Producto/Servicio</TableHead>
                            <TableHead>Cantidad</TableHead>
                            <TableHead>Precio Unit.</TableHead>
                            <TableHead className="text-right">Total</TableHead>
                            <TableHead><span className="sr-only">Acciones</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {fields.map((field, index) => (
                            <TableRow key={field.id}>
                                <TableCell>
                                    <Combobox
                                      options={productOptions}
                                      value={field.productId}
                                      onChange={(value) => handleProductChange(index, value)}
                                      placeholder="Selecciona..."
                                      searchPlaceholder="Buscar producto..."
                                      emptyText="No se encontraron productos."
                                    />
                                </TableCell>
                                <TableCell>
                                    <Input 
                                        type="number" 
                                        {...form.register(`items.${index}.quantity`)} 
                                        defaultValue={field.quantity}
                                        className="w-20"
                                    />
                                </TableCell>
                                <TableCell>
                                    <Input 
                                        type="number"
                                        readOnly 
                                        value={field.unitPrice?.toFixed(2) || '0.00'}
                                        className="w-24 bg-muted/50"
                                    />
                                </TableCell>
                                <TableCell className="text-right">
                                    ${((watchItems[index]?.quantity || 0) * (watchItems[index]?.unitPrice || 0)).toFixed(2)}
                                </TableCell>
                                <TableCell>
                                    <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                         {fields.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center h-24">
                                    Añade productos al presupuesto.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
            <Button type="button" variant="outline" size="sm" className="gap-1" onClick={handleAddProduct}>
                <PlusCircle className="h-3.5 w-3.5" />
                Añadir Producto
            </Button>
            {form.formState.errors.items && <p className="text-sm font-medium text-destructive">{form.formState.errors.items.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-8">
            <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
                <FormItem>
                <FormLabel>Notas Adicionales</FormLabel>
                <Textarea placeholder="Términos, condiciones u otra información relevante..." {...field} value={field.value ?? ''} />
                <FormMessage />
                </FormItem>
            )}
            />
            <div className="space-y-2 flex flex-col justify-end items-end">
                <div className="flex justify-between w-full max-w-sm">
                    <span className="text-muted-foreground">Subtotal:</span>
                    <span className="font-medium">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between w-full max-w-sm">
                    <span className="text-muted-foreground">Impuestos (IVA 21%):</span>
                    <span className="font-medium">${(subtotal * 0.21).toFixed(2)}</span>
                </div>
                <div className="text-lg font-bold flex justify-between w-full max-w-sm border-t pt-2 mt-2">
                    <span>Total:</span>
                    <span>${(subtotal * 1.21).toFixed(2)}</span>
                </div>
            </div>
        </div>

        <Button type="submit" disabled={isSaving} className="w-full md:w-auto">
          {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando...' : 'Guardar Presupuesto'}
        </Button>
      </form>
    </Form>
  );
}
