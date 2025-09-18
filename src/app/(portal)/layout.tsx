import type { Metadata } from "next";
import { Toaster } from "@/components/ui/toaster";
import "../globals.css";
import { AuthProvider } from "@/hooks/use-auth";
import { CompanyProvider } from "@/hooks/use-company";

export const metadata: Metadata = {
  title: "PymeWise Portal",
  description: "Portal de acceso para clientes y empleados.",
};

export default function PortalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AuthProvider>
        <CompanyProvider>
            {children}
            <Toaster />
        </CompanyProvider>
    </AuthProvider>
  );
}
