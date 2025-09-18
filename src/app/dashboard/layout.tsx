

'use client';
import type { ReactNode } from "react";
import React from 'react';
import { useCompany, CompanyProvider } from "@/hooks/use-company";
import { Briefcase, Building, Loader2, ShieldX, LogOut } from "lucide-react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import AppSidebar from "@/components/app-sidebar";
import AppHeader from "@/components/app-header";
import { useNotifications } from "@/hooks/use-notifications";
import { useAuth } from "@/hooks/use-auth";

const companySetupSchema = z.object({
  companyName: z.string().min(3, { message: "El nombre de la empresa es requerido." }),
});
type CompanySetupValues = z.infer<typeof companySetupSchema>;

function CompanySetupForm() {
    const { createCompanyForUser } = useCompany();
    const { signOut } = useAuth();
    const [isSubmitting, setIsSubmitting] = React.useState(false);
    const { toast } = useToast();

    const form = useForm<CompanySetupValues>({
        resolver: zodResolver(companySetupSchema),
        defaultValues: { companyName: "" },
    });

    const onSubmit = async (values: CompanySetupValues) => {
        setIsSubmitting(true);
        const { error } = await createCompanyForUser(values.companyName);
        if (error) {
            toast({
                title: "Error al crear la empresa",
                description: "Hubo un problema al guardar los datos. Revisa los permisos de la base de datos o intenta de nuevo.",
                variant: "destructive",
            });
            setIsSubmitting(false);
        }
    };

    return (
        <div className="flex min-h-screen w-full items-center justify-center bg-muted/40">
            <Card className="w-full max-w-md">
                <CardHeader>
                    <div className="flex items-center gap-3 mb-2">
                        <Briefcase className="h-8 w-8 text-primary" />
                        <CardTitle className="text-2xl font-headline">¡Un último paso!</CardTitle>
                    </div>
                    <CardDescription>
                        Para finalizar la configuración de tu cuenta, necesitamos que crees tu primera empresa.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                     <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                             <FormField
                                control={form.control}
                                name="companyName"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Nombre de tu Empresa</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Ej: Mi Pyme S.A." {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <Button type="submit" disabled={isSubmitting} className="w-full">
                                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {isSubmitting ? 'Creando empresa...' : 'Crear y Continuar'}
                            </Button>
                        </form>
                    </Form>
                </CardContent>
                 <CardFooter className="flex-col gap-4 border-t px-6 py-4">
                    <p className="text-xs text-center text-muted-foreground">
                        Si te uniste a una empresa existente y ves esta pantalla, puede que tu invitación aún no se haya procesado. Intenta cerrar sesión y volver a ingresar.
                    </p>
                    <Button variant="outline" className="w-full" onClick={signOut}>
                        <LogOut className="mr-2 h-4 w-4" />
                        Cerrar Sesión
                    </Button>
                </CardFooter>
            </Card>
        </div>
    )
}

function SubscriptionWall() {
    return (
        <div className="flex min-h-screen w-full items-center justify-center bg-muted/40">
            <Card className="w-full max-w-md text-center">
                <CardHeader>
                    <div className="flex flex-col items-center gap-3 mb-2">
                        <ShieldX className="h-10 w-10 text-destructive" />
                        <CardTitle className="text-2xl font-headline">Suscripción Requerida</CardTitle>
                    </div>
                    <CardDescription>
                       No tienes una suscripción activa para acceder a esta empresa. Por favor, contacta al administrador.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Button disabled>Ir a Facturación</Button>
                </CardContent>
            </Card>
        </div>
    )
}

function DashboardShell({ children }: { children: ReactNode }) {
  const { needsCompanySetup, subscription, loading: companyLoading } = useCompany();
  // Initialize the hook here to start listening for notifications
  useNotifications();

  if (companyLoading) {
      return (
          <div className="flex items-center justify-center h-screen bg-background">
              <div className="flex flex-col items-center space-y-4">
                  <Building className="h-12 w-12 text-primary animate-pulse" />
                  <p className="text-muted-foreground">Cargando empresa...</p>
              </div>
          </div>
      );
  }
  
  if (needsCompanySetup) {
    return <CompanySetupForm />;
  }

  // Once company is loaded and setup is not needed, check for subscription.
  // We allow access if there's no subscription object (free tier) or if it's active/trialing.
  const hasAccess = !subscription || subscription.status === 'active' || subscription.status === 'trialing';

  if (!hasAccess) {
      return <SubscriptionWall />;
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col w-full">
            <AppHeader />
            <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
                {children}
            </main>
        </div>
      </div>
    </SidebarProvider>
  );
}


export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <CompanyProvider>
      <DashboardShell>{children}</DashboardShell>
    </CompanyProvider>
  );
}
