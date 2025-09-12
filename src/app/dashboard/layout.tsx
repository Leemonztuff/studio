'use client';
import type { ReactNode } from "react";
import React from 'react';
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import AppSidebar from "@/components/app-sidebar";
import AppHeader from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  // The useAuth hook handles loading and redirection now, so this component is simpler.
  const { user } = useAuth();

  // If there's no user, the AuthProvider is already handling redirection.
  // We can return null or a loading spinner, but the provider handles the main loading state.
  if (!user) {
    return null; 
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen">
        <AppSidebar />
        <SidebarInset>
            <AppHeader />
            <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
              {children}
            </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
