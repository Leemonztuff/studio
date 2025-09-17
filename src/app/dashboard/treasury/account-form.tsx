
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
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Loader2 } from "lucide-react";
import { TreasuryAccount } from "@/hooks/use-treasury-accounts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";


export const accountSchema = z.object({
  name: z.string().min(2, { message: "El nombre es obligatorio." }),
  type: z.enum(["cash", "bank", "virtual"], { required_error: "Debe seleccionar un tipo."}),
  initialBalance: z.coerce.number().default(0),
  currency: z.string().min(3, "La moneda es obligatoria.").default("ARS"),
  isDefault: z.boolean().default(false),
});

export type AccountFormValues = z.infer<typeof accountSchema>;

interface AccountFormProps {
  onSubmit: (values: AccountFormValues) => void;
  defaultValues?: TreasuryAccount | null;
  isSaving?: boolean;
}

export function AccountForm({ onSubmit, defaultValues, isSaving }: AccountFormProps) {
  const form = useForm<AccountFormValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: {
      name: defaultValues?.name || "",
      type: defaultValues?.type || "cash",
      initialBalance: defaultValues?.initialBalance || 0,
      currency: defaultValues?.currency || "ARS",
      isDefault: defaultValues?.isDefault || false,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre de la Cuenta</FormLabel>
              <FormControl>
                <Input placeholder="Ej: Caja Chica, Banco Galicia" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Tipo de Cuenta</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Selecciona un tipo" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            <SelectItem value="cash">Efectivo</SelectItem>
                            <SelectItem value="bank">Banco</SelectItem>
                            <SelectItem value="virtual">Virtual</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="initialBalance"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Saldo Inicial</FormLabel>
                    <FormControl>
                        <Input type="number" step="0.01" placeholder="0.00" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
            />
        </div>

        <FormField
          control={form.control}
          name="isDefault"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
              <div className="space-y-0.5">
                <FormLabel>Cuenta por Defecto</FormLabel>
                <FormDescription>
                  Marcar como la cuenta predeterminada para gastos y pagos.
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

        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando...' : 'Guardar Cuenta'}
        </Button>
      </form>
    </Form>
  );
}
