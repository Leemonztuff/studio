
"use client";

import { z } from "zod";
import { useForm } from "react-hook-form";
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
import { DatePicker } from "@/components/ui/date-picker";
import { useCarriers } from "@/hooks/use-carriers";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";
import { DeliveryNote } from "@/hooks/use-delivery-notes";
import { Loader2 } from "lucide-react";


export const deliveryNoteStatusSchema = z.object({
  status: z.enum(["pending", "in_transit", "delivered", "cancelled"], {
    required_error: "El estado es obligatorio.",
  }),
  dispatchDate: z.date().optional(),
  estimatedDeliveryDate: z.date().optional(),
  carrierId: z.string().optional(),
  trackingNumber: z.string().optional(),
  notes: z.string().optional(),
  numberOfPackages: z.coerce.number().min(1, "Debe haber al menos 1 bulto.").optional(),
});

export type DeliveryNoteStatusFormValues = z.infer<typeof deliveryNoteStatusSchema>;

interface DeliveryNoteStatusFormProps {
  onSubmit: (values: DeliveryNoteStatusFormValues) => void;
  defaultValues: DeliveryNote;
  isSaving?: boolean;
}

export function DeliveryNoteStatusForm({ onSubmit, defaultValues, isSaving }: DeliveryNoteStatusFormProps) {
  const { carriers, loading: loadingCarriers } = useCarriers();
  
  const form = useForm<DeliveryNoteStatusFormValues>({
    resolver: zodResolver(deliveryNoteStatusSchema),
    defaultValues: {
      status: defaultValues?.status || "pending",
      dispatchDate: defaultValues?.dispatchDate?.toDate(),
      estimatedDeliveryDate: defaultValues?.estimatedDeliveryDate?.toDate(),
      carrierId: defaultValues?.carrierId || "",
      trackingNumber: defaultValues?.trackingNumber || "",
      notes: defaultValues?.notes || "",
      numberOfPackages: defaultValues?.numberOfPackages || 1,
    },
  });

  const carrierOptions: ComboboxOption[] = carriers.map(c => ({ value: c.id, label: c.name }));

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="status"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Estado del Envío</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecciona un estado" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="pending">Pendiente</SelectItem>
                  <SelectItem value="in_transit">En Tránsito</SelectItem>
                  <SelectItem value="delivered">Entregado</SelectItem>
                  <SelectItem value="cancelled">Anulado</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <div className="grid grid-cols-2 gap-4">
            <FormField
            control={form.control}
            name="carrierId"
            render={({ field }) => (
                <FormItem>
                <FormLabel>Transportista</FormLabel>
                <FormControl>
                    <Combobox
                        options={carrierOptions}
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Seleccionar transportista..."
                        searchPlaceholder="Buscar transportista..."
                        emptyText={loadingCarriers ? "Cargando..." : "No hay transportistas."}
                    />
                </FormControl>
                <FormMessage />
                </FormItem>
            )}
            />
            <FormField
                control={form.control}
                name="numberOfPackages"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Nº de Bultos</FormLabel>
                    <FormControl>
                        <Input type="number" min="1" placeholder="1" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
            />
        </div>
        
        <FormField
          control={form.control}
          name="trackingNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Número de Seguimiento</FormLabel>
              <FormControl>
                <Input placeholder="Ej: 123456789XYZ" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
            <FormField
            control={form.control}
            name="dispatchDate"
            render={({ field }) => (
                <FormItem className="flex flex-col">
                    <FormLabel>Fecha de Despacho</FormLabel>
                    <DatePicker date={field.value} setDate={field.onChange} />
                    <FormMessage />
                </FormItem>
            )}
            />
            <FormField
            control={form.control}
            name="estimatedDeliveryDate"
            render={({ field }) => (
                <FormItem className="flex flex-col">
                    <FormLabel>Fecha Estimada de Entrega</FormLabel>
                     <DatePicker date={field.value} setDate={field.onChange} />
                    <FormMessage />
                </FormItem>
            )}
            />
        </div>

        <Button type="submit" disabled={isSaving} className="w-full">
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isSaving ? 'Guardando...' : 'Guardar Estado'}
        </Button>
      </form>
    </Form>
  );
}
