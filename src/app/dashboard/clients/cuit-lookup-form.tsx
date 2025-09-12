
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { fetchCuitInfo, FetchCuitInfoOutput } from "@/ai/flows/fetch-cuit-info-flow";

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
import { Loader2, Search } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const formSchema = z.object({
  cuit: z.string().regex(/^\d{11}$/, "El CUIT debe tener 11 dígitos sin guiones."),
});

type FormValues = z.infer<typeof formSchema>;
export type CuitData = FetchCuitInfoOutput;

interface CuitLookupFormProps {
    onDataFound: (data: CuitData) => void;
}

export function CuitLookupForm({ onDataFound }: CuitLookupFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      cuit: "",
    },
  });

  async function onSubmit(values: FormValues) {
    setIsLoading(true);
    setError(null);
    try {
      const result = await fetchCuitInfo({ cuit: values.cuit });
      if (result.name) {
        onDataFound(result);
      } else {
        setError("No se encontraron datos para el CUIT ingresado. Verifique el número e intente de nuevo.");
      }
    } catch (e) {
      console.error("Error fetching CUIT info:", e);
      setError("Error al buscar el CUIT. El servicio podría no estar disponible.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="cuit"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Número de CUIT</FormLabel>
                <FormControl>
                  <Input placeholder="Ej: 20123456789" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" disabled={isLoading} className="w-full gap-2">
            {isLoading ? <Loader2 className="animate-spin" /> : <Search />}
            {isLoading ? "Buscando..." : "Buscar y Autocompletar"}
          </Button>
        </form>
      </Form>
      {error && (
         <Alert variant="destructive">
            <AlertTitle>Búsqueda fallida</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
