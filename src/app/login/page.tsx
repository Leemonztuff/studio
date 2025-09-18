
"use client";

import Image from "next/image";
import Link from "next/link";
import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Briefcase, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useCompany } from "@/hooks/use-company";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";

const loginSchema = z.object({
  email: z.string().email({ message: "Debe ser un email válido." }),
  password: z.string().min(6, { message: "La contraseña es requerida." }),
});

const signUpSchema = z.object({
  name: z.string().min(2, { message: "El nombre es requerido." }),
  companyName: z.string().min(3, { message: "El nombre de la empresa es requerido."}),
  email: z.string().email({ message: "Debe ser un email válido." }),
  password: z.string().min(6, { message: "La contraseña debe tener al menos 6 caracteres." }),
});

type LoginValues = z.infer<typeof loginSchema>;
type SignUpValues = z.infer<typeof signUpSchema>;

function LoginForm({ onSwitch }: { onSwitch: () => void }) {
  const { signInWithEmail } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const handleLogin = async (values: LoginValues) => {
    setIsSubmitting(true);
    const { error } = await signInWithEmail(values.email, values.password);
    if (error) {
      toast({
        title: "Error al iniciar sesión",
        description: "Las credenciales son incorrectas. Por favor, intenta de nuevo.",
        variant: "destructive",
      });
       setIsSubmitting(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleLogin)} className="space-y-4">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input placeholder="tu@email.com" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Contraseña</FormLabel>
              <FormControl>
                <Input type="password" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" disabled={isSubmitting} className="w-full">
           {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSubmitting ? 'Ingresando...' : 'Iniciar Sesión'}
        </Button>
        <div className="mt-4 text-center text-sm">
          ¿No tienes una cuenta?{" "}
          <Button variant="link" type="button" onClick={onSwitch} className="p-0 h-auto">
            Regístrate
          </Button>
        </div>
      </form>
    </Form>
  );
}


function SignUpForm({ onSwitch }: { onSwitch: () => void }) {
  const { setupUserAndCompany } = useCompany();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

   const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", companyName: "", email: "", password: "" },
  });

  const handleSignUp = async (values: SignUpValues) => {
    setIsSubmitting(true);
    const { error } = await setupUserAndCompany(values);
    
    if (error) {
        toast({
            title: "Error en el registro",
            description: "Este email ya podría estar en uso o la contraseña es muy débil. Intenta de nuevo.",
            variant: "destructive",
        });
        setIsSubmitting(false);
    } else {
         toast({
            title: "¡Registro Exitoso!",
            description: "Ahora serás redirigido al dashboard.",
        });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSignUp)} className="grid gap-4">
        <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
            <FormItem>
                <FormLabel>Nombre Completo</FormLabel>
                <FormControl>
                <Input placeholder="Juan Pérez" {...field} />
                </FormControl>
                <FormMessage />
            </FormItem>
            )}
        />
        <FormField
            control={form.control}
            name="companyName"
            render={({ field }) => (
            <FormItem>
                <FormLabel>Nombre de tu Empresa</FormLabel>
                <FormControl>
                <Input placeholder="Mi Pyme S.A." {...field} />
                </FormControl>
                <FormMessage />
            </FormItem>
            )}
        />
        <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
            <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                <Input placeholder="tu@email.com" {...field} />
                </FormControl>
                <FormMessage />
            </FormItem>
            )}
        />
        <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
            <FormItem>
                <FormLabel>Contraseña</FormLabel>
                <FormControl>
                <Input type="password" {...field} />
                </FormControl>
                <FormMessage />
            </FormItem>
            )}
        />
        <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isSubmitting ? 'Creando cuenta...' : 'Registrarse'}
        </Button>
        <div className="mt-4 text-center text-sm">
            ¿Ya tienes una cuenta?{" "}
            <Button variant="link" type="button" onClick={onSwitch} className="p-0 h-auto">
                Inicia Sesión
            </Button>
        </div>
      </form>
    </Form>
  )
}


export default function LoginPage() {
  const { loading: authLoading } = useAuth();
  const [showLogin, setShowLogin] = useState(true);

  if (authLoading) {
    return (
        <div className="flex items-center justify-center h-screen bg-background">
            <div className="flex flex-col items-center space-y-4">
                <Briefcase className="h-12 w-12 text-primary animate-pulse" />
                <p className="text-muted-foreground">Cargando PymeWise...</p>
            </div>
        </div>
    );
  }

  return (
    <div className="w-full lg:grid lg:min-h-screen lg:grid-cols-2 xl:min-h-screen">
      <div className="flex items-center justify-center py-12 px-4">
        <div className="mx-auto grid w-[350px] gap-6">
          <div className="grid gap-2 text-center">
            <h1 className="text-3xl font-bold font-headline">{showLogin ? "Bienvenido de Vuelta" : "Crear una Cuenta"}</h1>
            <p className="text-balance text-muted-foreground">
              {showLogin ? "Ingresa tus credenciales para acceder a tu panel." : "Completa el formulario para empezar a gestionar tu pyme."}
            </p>
          </div>
          {showLogin ? <LoginForm onSwitch={() => setShowLogin(false)} /> : <SignUpForm onSwitch={() => setShowLogin(true)} />}
        </div>
      </div>
      <div className="hidden bg-muted lg:block">
        <div className="flex flex-col items-center justify-center h-full w-full bg-primary text-primary-foreground">
            <Image src="/briefcase.svg" alt="Logo de PymeWise" width={96} height={96} data-ai-hint="logo briefcase" />
            <h1 className="text-5xl font-bold font-headline mt-4">PymeWise</h1>
            <p className="mt-2 text-lg text-primary-foreground/80">Gestión empresarial inteligente</p>
        </div>
      </div>
    </div>
  );
}
