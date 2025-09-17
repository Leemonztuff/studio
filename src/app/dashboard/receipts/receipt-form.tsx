
"use client";

import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import React, { useState, useEffect, useMemo } from "react";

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
import { Textarea } from "@/components/ui/textarea";
import { Loader2, AlertCircle } from "lucide-react";
import { DatePicker } from "@/components/ui/date-picker";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useTreasuryAccounts } from "@/hooks/use-treasury-accounts";
import { useClients } from "@/hooks/use-clients";
import { useInvoices, Invoice } from "@/hooks/use-invoices";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format } from "date-fns";


export const receiptSchema = z.object({
  clientId: z.string().min(1, "Debes seleccionar un cliente."),
  treasuryAccountId: z.string().min(1, "Debes seleccionar una cuenta de destino."),
  date: z.date({ required_error: "La fecha es obligatoria." }),
  amount: z.coerce.number().min(0.01, "El monto debe ser mayor a cero."),
  imputations: z.array(z.object({
    invoiceId: z.string(),
    amount: z.coerce.number(),
  })),
  notes: z.string().optional(),
}).refine(data => {
    const totalImputed = data.imputations.reduce((acc, imp) => acc + imp.amount, 0);
    return Math.abs(totalImputed - data.amount) < 0.01;
}, {
    message: "El monto total imputado debe ser igual al monto del recibo.",
    path: ["amount"],
});

export type ReceiptFormValues = z.infer<typeof receiptSchema>;

interface ReceiptFormProps {
  onSubmit: (values: ReceiptFormValues) => void;
  isSaving?: boolean;
}

export function ReceiptForm({ onSubmit, isSaving }: ReceiptFormProps) {
  const { clients, loading: loadingClients } = useClients();
  const { accounts, loading: loadingAccounts } = useTreasuryAccounts();
  const { invoices, loading: loadingInvoices } = useInvoices();

  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [pendingInvoices, setPendingInvoices] = useState<Invoice[]>([]);
  
  const form = useForm<ReceiptFormValues>({
    resolver: zodResolver(receiptSchema),
    defaultValues: {
      date: new Date(),
      amount: 0,
      imputations: [],
    },
  });
  
  const clientOptions: ComboboxOption[] = clients.map(c => ({ value: c.id, label: c.name }));
  const accountOptions: ComboboxOption[] = accounts.map(a => ({ value: a.id, label: a.name }));
  
  const watchImputations = form.watch("imputations");

  useEffect(() => {
    if (selectedClientId) {
      const clientInvoices = invoices.filter(inv => inv.clientId === selectedClientId && inv.status !== 'paid' && inv.status !== 'cancelled');
      setPendingInvoices(clientInvoices);
      form.reset({ ...form.getValues(), imputations: [], amount: 0, clientId: selectedClientId, date: new Date() });
    } else {
      setPendingInvoices([]);
    }
  }, [selectedClientId, invoices, form]);


  useEffect(() => {
    const totalImputed = watchImputations.reduce((acc, imp) => acc + (imp.amount || 0), 0);
    form.setValue("amount", totalImputed);
  }, [watchImputations, form]);

  const handleImputationChange = (invoiceId: string, checked: boolean) => {
    const currentImputations = form.getValues("imputations");
    const invoice = pendingInvoices.find(inv => inv.id === invoiceId);
    if (!invoice) return;

    if (checked) {
      form.setValue("imputations", [
        ...currentImputations,
        { invoiceId, amount: invoice.pendingAmount },
      ]);
    } else {
      form.setValue("imputations", currentImputations.filter(imp => imp.invoiceId !== invoiceId));
    }
  };

  const handleAmountChange = (invoiceId: string, newAmount: number) => {
    const currentImputations = form.getValues("imputations");
    const invoice = pendingInvoices.find(inv => inv.id === invoiceId);
    if (!invoice) return;

    const validatedAmount = Math.max(0, Math.min(newAmount, invoice.pendingAmount));

    form.setValue(
      "imputations",
      currentImputations.map(imp =>
        imp.invoiceId === invoiceId ? { ...imp, amount: validatedAmount } : imp
      )
    );
  };
  
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="clientId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Cliente</FormLabel>
                <FormControl>
                  <Combobox
                    options={clientOptions}
                    value={field.value}
                    onChange={(value) => {
                      field.onChange(value);
                      setSelectedClientId(value);
                    }}
                    placeholder="Seleccionar cliente..."
                    searchPlaceholder="Buscar cliente..."
                    emptyText={loadingClients ? "Cargando..." : "No hay clientes."}
                  />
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
                <FormLabel>Fecha del Cobro</FormLabel>
                <DatePicker date={field.value} setDate={field.onChange} />
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        
        {selectedClientId && (
            <div className="space-y-4">
                <h4 className="font-medium text-lg">Imputar Pago a Facturas</h4>
                {loadingInvoices ? <p>Cargando facturas...</p> : 
                 pendingInvoices.length === 0 ? (
                     <Alert variant="default">
                        <AlertCircle className="h-4 w-4" />
                        <AlertTitle>Sin Deudas</AlertTitle>
                        <AlertDescription>Este cliente no tiene facturas pendientes de pago.</AlertDescription>
                    </Alert>
                 ) : (
                    <ScrollArea className="h-64 w-full rounded-md border p-4">
                        <div className="space-y-4">
                            {pendingInvoices.map(invoice => {
                                const isChecked = watchImputations.some(imp => imp.invoiceId === invoice.id);
                                const imputedAmount = watchImputations.find(imp => imp.invoiceId === invoice.id)?.amount;

                                return (
                                <div key={invoice.id} className="flex items-center gap-4 p-2 rounded-md border">
                                    <Checkbox
                                        id={`inv-${invoice.id}`}
                                        checked={isChecked}
                                        onCheckedChange={(checked) => handleImputationChange(invoice.id, Boolean(checked))}
                                    />
                                    <label htmlFor={`inv-${invoice.id}`} className="flex-1 text-sm">
                                        <div className="flex justify-between">
                                            <span>{invoice.invoiceNumber}</span>
                                            <span className="font-bold text-destructive">Pendiente: ${invoice.pendingAmount.toFixed(2)}</span>
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            {format(invoice.date.toDate(), 'dd/MM/yyyy')} - Total: ${invoice.total.toFixed(2)}
                                        </div>
                                    </label>
                                    <Input
                                        type="number"
                                        className="w-32 h-8"
                                        placeholder="Monto"
                                        disabled={!isChecked}
                                        value={imputedAmount ?? ""}
                                        onChange={(e) => handleAmountChange(invoice.id, e.target.valueAsNumber)}
                                        max={invoice.pendingAmount}
                                    />
                                </div>
                            )})}
                        </div>
                    </ScrollArea>
                 )}
            </div>
        )}
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                <FormItem>
                    <FormLabel>Monto Total del Cobro</FormLabel>
                    <FormControl>
                    <Input type="number" step="0.01" {...field} readOnly className="font-bold text-lg h-12"/>
                    </FormControl>
                    <FormDescription>Este monto se calcula automáticamente.</FormDescription>
                    <FormMessage />
                </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="treasuryAccountId"
                render={({ field }) => (
                <FormItem>
                    <FormLabel>Depositar en Cuenta</FormLabel>
                    <FormControl>
                    <Combobox
                        options={accountOptions}
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Seleccionar cuenta..."
                        searchPlaceholder="Buscar..."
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
              <Textarea placeholder="Ej: Pago parcial, transferencia bancaria..." {...field} />
              <FormMessage />
            </FormItem>
          )}
        />
        
        <Button type="submit" disabled={isSaving} className="w-full">
          {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? "Guardando Cobro..." : "Guardar Cobro y Generar Recibo"}
        </Button>
      </form>
    </Form>
  );
}
