"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { generateSalesReportSummary } from "@/ai/flows/ai-sales-report-summary";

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
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Bot, Sparkles } from "lucide-react";

const formSchema = z.object({
  timePeriod: z.enum(["daily", "weekly", "monthly", "yearly"], {
    required_error: "Debe seleccionar un período de tiempo.",
  }),
  productCategory: z.string().optional(),
  salesTarget: z.coerce.number().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export default function AiReportGenerator() {
  const [summary, setSummary] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      timePeriod: "monthly",
      productCategory: "",
      salesTarget: 50000,
    },
  });

  async function onSubmit(values: FormValues) {
    setIsLoading(true);
    setSummary("");
    setError(null);
    try {
      const result = await generateSalesReportSummary(values);
      setSummary(result.summary);
    } catch (e) {
      console.error("Error generating report:", e);
      setError("Error al generar el resumen. Por favor, intente de nuevo.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <FormField
            control={form.control}
            name="timePeriod"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Período de Tiempo</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona un período" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="daily">Diario</SelectItem>
                    <SelectItem value="weekly">Semanal</SelectItem>
                    <SelectItem value="monthly">Mensual</SelectItem>
                    <SelectItem value="yearly">Anual</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="productCategory"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Categoría de Producto (Opcional)</FormLabel>
                <FormControl>
                  <Input placeholder="Ej: Electrónica" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="salesTarget"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Objetivo de Ventas (Opcional)</FormLabel>
                <FormControl>
                  <Input type="number" placeholder="Ej: 50000" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" disabled={isLoading} className="gap-2">
            <Sparkles className="h-4 w-4" />
            {isLoading ? "Generando..." : "Generar Resumen"}
          </Button>
        </form>
      </Form>

      <div>
        <h3 className="text-lg font-semibold mb-2 font-headline">Resumen Generado</h3>
        <Card className="min-h-[280px] bg-muted/30">
          <CardContent className="p-6">
            {isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-[85%]" />
                <Skeleton className="h-4 w-[90%]" />
              </div>
            ) : error ? (
                <p className="text-sm text-destructive">{error}</p>
            ) : summary ? (
                <div className="prose prose-sm max-w-none text-foreground">
                    <p className="flex items-start gap-3">
                        <Bot className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                        <span>{summary}</span>
                    </p>
                </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                El resumen de tu reporte aparecerá aquí.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
