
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
import { Textarea } from "@/components/ui/textarea";
import { Client } from "@/hooks/use-clients";
import { Loader2 } from "lucide-react";
import { 
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue 
} from "@/components/ui/select";
import { useCovenants } from "@/hooks/use-covenants";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";


export const clientSchema = z.object({
  name: z.string().min(2, { message: "El nombre debe tener al menos 2 caracteres." }),
  email: z.string().email({ message: "Debe ser un email válido." }).optional().or(z.literal('')),
  taxId: z.string().optional(),
  taxCondition: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
  covenantId: z.string().optional(),
});

export type ClientFormValues = z.infer<typeof clientSchema>;

interface ClientFormProps {
  onSubmit: (values: ClientFormValues) => void;
  defaultValues?: Partial<ClientFormValues> | null;
  isSaving?: boolean;
}

export function ClientForm({ onSubmit, defaultValues, isSaving }: ClientFormProps) {
  const { covenants, loading: loadingCovenants } = useCovenants();
  
  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      name: defaultValues?.name || "",
      email: defaultValues?.email || "",
      taxId: defaultValues?.taxId || "",
      taxCondition: defaultValues?.taxCondition || "Consumidor Final",
      phone: defaultValues?.phone || "",
      address: defaultValues?.address || "",
      notes: defaultValues?.notes || "",
      covenantId: defaultValues?.covenantId || "",
    },
  });

  const covenantOptions: ComboboxOption[] = covenants.map(c => ({
    value: c.id,
    label: c.name,
  }));

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre Completo o Razón Social</FormLabel>
              <FormControl>
                <Input placeholder="Ej: Juan Pérez" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
                <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                    <Input type="email" placeholder="cliente@email.com" {...field} />
                </FormControl>
                <FormMessage />
                </FormItem>
            )}
            />
             <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
                <FormItem>
                <FormLabel>Teléfono</FormLabel>
                <FormControl>
                    <Input placeholder="+54 9 11 12345678" {...field} />
                </FormControl>
                <FormMessage />
                </FormItem>
            )}
            />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
                control={form.control}
                name="taxId"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>CUIT/CUIL (Opcional)</FormLabel>
                    <FormControl>
                        <Input placeholder="20-12345678-9" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="taxCondition"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Condición frente al IVA</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Selecciona una condición" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            <SelectItem value="Responsable Inscripto">Responsable Inscripto</SelectItem>
                            <SelectItem value="Monotributista">Monotributista</SelectItem>
                            <SelectItem value="Exento">Exento</SelectItem>
                            <SelectItem value="Consumidor Final">Consumidor Final</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
            />
        </div>
        
        <FormField
            control={form.control}
            name="address"
            render={({ field }) => (
                <FormItem>
                <FormLabel>Dirección (Opcional)</FormLabel>
                <FormControl>
                    <Input placeholder="Calle Falsa 123, Localidad, Provincia" {...field} />
                </FormControl>
                <FormMessage />
                </FormItem>
            )}
        />
        
        <FormField
            control={form.control}
            name="covenantId"
            render={({ field }) => (
                <FormItem>
                    <FormLabel>Convenio Asignado (Opcional)</FormLabel>
                    <FormControl>
                        <Combobox
                            options={covenantOptions}
                            value={field.value}
                            onChange={field.onChange}
                            placeholder="Seleccionar convenio..."
                            searchPlaceholder="Buscar convenio..."
                            emptyText={loadingCovenants ? "Cargando..." : "No se encontraron convenios."}
                        />
                    </FormControl>
                    <FormMessage />
                </FormItem>
            )}
        />


        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notas (Opcional)</FormLabel>
              <FormControl>
                <Textarea placeholder="Información relevante sobre el cliente..." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando...' : 'Guardar Cliente'}
        </Button>
      </form>
    </Form>
  );
}
