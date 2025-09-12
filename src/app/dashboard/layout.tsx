'use client';
import type { ReactNode } from "react";
import React from 'react';
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import AppSidebar from "@/components/app-sidebar";
import AppHeader from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";
import { CompanyProvider } from "@/hooks/use-company";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  if (!user) {
    return null; 
  }

  return (
    <CompanyProvider>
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
    </CompanyProvider>
  );
}
