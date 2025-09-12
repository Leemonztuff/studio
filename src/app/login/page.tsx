
"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from 'next/navigation';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Briefcase } from "lucide-react";
import { auth } from "@/lib/firebase";
import { GoogleAuthProvider, signInWithRedirect, getRedirectResult, signInWithEmailAndPassword } from "firebase/auth";
import React from "react";
import { useToast } from "@/hooks/use-toast";

export default function LoginPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const { toast } = useToast();

  React.useEffect(() => {
    const checkRedirect = async () => {
        try {
            const result = await getRedirectResult(auth);
        } catch (error) {
            console.error("Error during redirect result check: ", error);
        } finally {
            setIsLoading(false);
        }
    };
    checkRedirect();
  }, []);

  const handleGoogleSignIn = async () => {
    const provider = new GoogleAuthProvider();
    setIsLoading(true);
    await signInWithRedirect(auth, provider);
  };
  
  const handleEmailSignIn = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    if (!email || !password) {
        toast({
            title: "Campos incompletos",
            description: "Por favor, introduce tu email y contraseña.",
            variant: "destructive",
        });
        setIsSubmitting(false);
        return;
    }

    try {
        await signInWithEmailAndPassword(auth, email, password);
        // onAuthStateChanged in AuthProvider will handle the redirect
    } catch (error: any) {
        console.error("Error signing in with email: ", error);
        toast({
            title: "Error al iniciar sesión",
            description: "Las credenciales son incorrectas. Por favor, inténtalo de nuevo.",
            variant: "destructive",
        });
    } finally {
        setIsSubmitting(false);
    }
  };


  if (isLoading) {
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
      <div className="flex items-center justify-center py-12">
        <div className="mx-auto grid w-[350px] gap-6">
          <div className="grid gap-2 text-center">
            <h1 className="text-3xl font-bold font-headline">Iniciar Sesión</h1>
            <p className="text-balance text-muted-foreground">
              Accede a tu panel de control
            </p>
          </div>
          <form onSubmit={handleEmailSignIn} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="m@example.com"
                required
                disabled={isSubmitting}
              />
            </div>
            <div className="grid gap-2">
              <div className="flex items-center">
                <Label htmlFor="password">Contraseña</Label>
              </div>
              <Input id="password" name="password" type="password" required disabled={isSubmitting} />
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Iniciando Sesión..." : "Iniciar Sesión"}
            </Button>
            <Button variant="outline" className="w-full" onClick={handleGoogleSignIn} disabled={isSubmitting}>
              Iniciar Sesión con Google
            </Button>
          </form>
          <div className="mt-4 text-center text-sm">
            ¿Aún no tienes cuenta?{" "}
            <Link href="#" className="underline">
              Contacta con ventas
            </Link>
          </div>
        </div>
      </div>
      <div className="hidden bg-muted lg:block">
        <div className="flex flex-col items-center justify-center h-full w-full bg-primary/10 text-primary-foreground" style={{backgroundColor: 'hsl(var(--primary))'}}>
            <Briefcase className="h-24 w-24" />
            <h1 className="text-5xl font-bold font-headline mt-4">PymeWise</h1>
            <p className="mt-2 text-lg text-primary-foreground/80">Gestión empresarial inteligente</p>
        </div>
      </div>
    </div>
  );
}
