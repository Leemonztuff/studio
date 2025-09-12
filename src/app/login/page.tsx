"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from 'next/navigation';
import { Button } from "@/components/ui/button";
import { Briefcase } from "lucide-react";
import { auth } from "@/lib/firebase";
import { GoogleAuthProvider, signInWithRedirect, getRedirectResult } from "firebase/auth";
import React from "react";

export default function LoginPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(true); // Start with loading true

  React.useEffect(() => {
    const checkRedirect = async () => {
        try {
            const result = await getRedirectResult(auth);
            // If result is not null, onAuthStateChanged in AuthProvider will handle the redirect.
            // If result is null, it means the user just landed on the page, so we stop loading.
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
    // signInWithRedirect will navigate away from the app.
    // The useEffect hook will handle the result when the user is redirected back.
    await signInWithRedirect(auth, provider);
  };

  return (
    <div className="w-full lg:grid lg:min-h-screen lg:grid-cols-2 xl:min-h-screen">
      <div className="flex items-center justify-center py-12">
        <div className="mx-auto grid w-[350px] gap-6">
          <div className="grid gap-2 text-center">
            <h1 className="text-3xl font-bold font-headline">Iniciar Sesión</h1>
            <p className="text-balance text-muted-foreground">
              Accede a tu panel de control con tu cuenta de Google
            </p>
          </div>
          <div className="grid gap-4">
            <Button variant="outline" className="w-full" onClick={handleGoogleSignIn} disabled={isLoading}>
              {isLoading ? "Cargando..." : "Iniciar Sesión con Google"}
            </Button>
          </div>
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
