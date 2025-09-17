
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
import { Loader2 } from "lucide-react";
import { DatePicker } from "@/components/ui/date-picker";
import { Expense } from "@/hooks/use-expenses";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTreasuryAccounts } from "@/hooks/use-treasury-accounts";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";


export const expenseSchema = z.object({
  date: z.date({ required_error: "La fecha es obligatoria." }),
  description: z.string().min(3, "La descripción es obligatoria."),
  amount: z.coerce.number().min(0.01, "El monto debe ser mayor a cero."),
  category: z.string().min(1, "La categoría es obligatoria."),
  treasuryAccountId: z.string().min(1, "Debes seleccionar una cuenta de origen."),
  paymentMethod: z.enum(["cash", "bank_transfer", "credit_card", "other"]),
  notes: z.string().optional(),
});

export type ExpenseFormValues = z.infer<typeof expenseSchema>;

interface ExpenseFormProps {
  onSubmit: (values: ExpenseFormValues) => void;
  defaultValues?: Expense | null;
  isSaving?: boolean;
}

const expenseCategories = [
    "Alquiler",
    "Sueldos y Salarios",
    "Servicios Públicos", // (Luz, Agua, Gas)
    "Internet y Telefonía",
    "Marketing y Publicidad",
    "Insumos de Oficina",
    "Impuestos",
    "Viáticos",
    "Reparaciones y Mantenimiento",
    "Otros",
];


export function ExpenseForm({ onSubmit, defaultValues, isSaving }: ExpenseFormProps) {
  const { accounts, loading: loadingAccounts } = useTreasuryAccounts();

  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: defaultValues ? {
      ...defaultValues,
      date: defaultValues.date.toDate(),
      notes: defaultValues.notes || "",
    } : {
      date: new Date(),
      description: "",
      amount: 0,
      category: "",
      treasuryAccountId: accounts.find(acc => acc.isDefault)?.id || "",
      paymentMethod: "cash",
      notes: "",
    },
  });

  const accountOptions: ComboboxOption[] = accounts.map(acc => ({
    value: acc.id,
    label: acc.name,
  }));


  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Descripción del Gasto</FormLabel>
              <FormControl>
                <Input placeholder="Ej: Factura de luz Enero" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
            control={form.control}
            name="amount"
            render={({ field }) => (
                <FormItem>
                <FormLabel>Monto</FormLabel>
                <FormControl>
                    <Input type="number" step="0.01" placeholder="0.00" {...field} />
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
                <FormLabel>Fecha del Gasto</FormLabel>
                <FormControl>
                    <DatePicker date={field.value} setDate={field.onChange} />
                </FormControl>
                <FormMessage />
                </FormItem>
            )}
            />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Categoría</FormLabel>
                     <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Selecciona una categoría" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            {expenseCategories.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="treasuryAccountId"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Cuenta de Origen</FormLabel>
                         <FormControl>
                            <Combobox
                                options={accountOptions}
                                value={field.value}
                                onChange={field.onChange}
                                placeholder="Seleccionar cuenta..."
                                searchPlaceholder="Buscar cuenta..."
                                emptyText={loadingAccounts ? "Cargando..." : "No hay cuentas."}
                            />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
        </div>

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notas (Opcional)</FormLabel>
              <FormControl>
                <Textarea placeholder="Información adicional sobre el gasto..." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isSaving} className="w-full">
           {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Guardando...' : 'Guardar Gasto'}
        </Button>
      </form>
    </Form>
  );
}
