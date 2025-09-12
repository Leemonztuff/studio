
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
import { Shipment, ShipmentStatus } from "@/hooks/use-shipments";
import { Loader2 } from "lucide-react";

export const shipmentStatusSchema = z.object({
  status: z.enum(["pending", "in_transit", "delivered", "cancelled"], {
    required_error: "Debe seleccionar un estado.",
  }),
  trackingNumber: z.string().optional(),
});

export type ShipmentStatusFormValues = z.infer<typeof shipmentStatusSchema>;

interface ShipmentStatusFormProps {
  onSubmit: (values: ShipmentStatusFormValues) => void;
  defaultValues: Shipment;
  isSaving?: boolean;
}

export function ShipmentStatusForm({ onSubmit, defaultValues, isSaving }: ShipmentStatusFormProps) {
  const form = useForm<ShipmentStatusFormValues>({
    resolver: zodResolver(shipmentStatusSchema),
    defaultValues: {
      status: defaultValues?.status || "pending",
      trackingNumber: defaultValues?.trackingNumber || "",
    },
  });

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
                  <SelectItem value="cancelled">Cancelado</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <FormField
          control={form.control}
          name="trackingNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nº de Seguimiento (Opcional)</FormLabel>
              <FormControl>
                <Input placeholder="Ej: TRK123456789" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando...' : 'Actualizar Envío'}
        </Button>
      </form>
    </Form>
  );
}
