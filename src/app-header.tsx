
'use client';
import Link from "next/link";
import React from 'react';
import { usePathname } from 'next/navigation';
import {
  Search,
  Building,
  ChevronsUpDown
} from "lucide-react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from '@/components/ui/sidebar';
import Image from "next/image";
import { useAuth } from "@/hooks/use-auth";
import { useCompany } from "@/hooks/use-company";
import { Skeleton } from "./ui/skeleton";

const breadcrumbNameMap: { [key: string]: string } = {
  '/dashboard': 'Dashboard',
  '/dashboard/orders': 'Notas de Pedido',
  '/dashboard/proformas': 'Facturas Proforma',
  '/dashboard/invoices': 'Facturas de Venta',
  '/dashboard/receipts': 'Recibos',
  '/dashboard/purchases': 'Compras',
  '/dashboard/logistics': 'Logística',
  '/dashboard/expenses': 'Gastos',
  '/dashboard/products': 'Productos',
  '/dashboard/clients': 'Clientes',
  '/dashboard/suppliers': 'Proveedores',
  '/dashboard/covenants': 'Convenios',
  '/dashboard/pricelists': 'Listas de Precios',
  '/dashboard/reports': 'Reportes',
  '/dashboard/settings': 'Ajustes',
};


export default function AppHeader() {
  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const { activeCompany, companies, setActiveCompany, loading: companyLoading } = useCompany();
  const pathnames = pathname.split('/').filter(x => x);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-background px-4 sm:static sm:h-auto sm:border-0 sm:bg-transparent sm:px-6">
      <SidebarTrigger className="sm:hidden" />
      
      <Breadcrumb className="hidden md:flex">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/dashboard">PymeWise</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          {pathnames.map((value, index) => {
            const href = `/${pathnames.slice(0, index + 1).join('/')}`;
            const isLast = index === pathnames.length - 1;
            const name = breadcrumbNameMap[href] || value;
            return (
              <React.Fragment key={href}>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  {isLast ? (
                    <BreadcrumbPage>{name}</BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink asChild>
                      <Link href={href}>{name}</Link>
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </React.Fragment>
            );
          })}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="relative ml-auto flex items-center gap-4">
        
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-[200px] justify-between">
                    {companyLoading ? <Skeleton className="h-5 w-3/4" /> : 
                    activeCompany ? (
                        <>
                            <Building className="mr-2 h-4 w-4" />
                            <span className="truncate">{activeCompany.name}</span>
                        </>
                    ) : "Seleccionar Empresa"}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-[200px]" align="end">
                <DropdownMenuLabel>Mis Empresas</DropdownMenuLabel>
                {companies.map(company => (
                    <DropdownMenuItem key={company.id} onSelect={() => setActiveCompany(company.id)}>
                        {company.name}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
            <DropdownMenuTrigger asChild>
            <Button
                variant="outline"
                size="icon"
                className="overflow-hidden rounded-full"
            >
                <Image
                src={user?.photoURL || "https://picsum.photos/seed/10/36/36"}
                width={36}
                height={36}
                alt="Avatar"
                className="overflow-hidden rounded-full"
                data-ai-hint="person face"
                />
            </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
            <DropdownMenuLabel>{user?.displayName || 'Mi Cuenta'}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
                <Link href="/dashboard/settings">Ajustes</Link>
            </DropdownMenuItem>
            <DropdownMenuItem>Soporte</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={signOut}>
                Cerrar Sesión
            </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
