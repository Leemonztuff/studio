'use client';
import Link from "next/link";
import React from 'react';
import { usePathname } from 'next/navigation';
import {
  Search,
  Bell,
  Check,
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
import { SidebarTrigger } from '@/components/ui/sidebar';
import Image from "next/image";
import { useAuth } from "@/hooks/use-auth";
import { useNotifications } from "@/hooks/use-notifications";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./ui/card";
import { formatDistanceToNow } from "date-fns";
import { es } from 'date-fns/locale';
import { GlobalSearch } from "./global-search";

const breadcrumbNameMap: { [key: string]: string } = {
  '/dashboard': 'Dashboard',
  '/dashboard/orders': 'Notas de Pedido',
  '/dashboard/proformas': 'Facturas Proforma',
  '/dashboard/invoices': 'Facturas',
  '/dashboard/receipts': 'Recibos',
  '/dashboard/purchases': 'Compras',
  '/dashboard/shipping': 'Envíos',
  '/dashboard/warehouse': 'Gestión de Almacén',
  '/dashboard/expenses': 'Gastos',
  '/dashboard/products': 'Productos',
  '/dashboard/clients': 'Clientes',
  '/dashboard/suppliers': 'Proveedores',
  '/dashboard/covenants': 'Convenios',
  '/dashboard/pricelists': 'Listas de Precios',
  '/dashboard/reports': 'Reportes',
  '/dashboard/settings': 'Ajustes',
  '/dashboard/notifications': 'Notificaciones',
};


export default function AppHeader() {
  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const { notifications, markAllAsRead } = useNotifications();
  const pathnames = pathname.split('/').filter(x => x);

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-background px-4 sm:static sm:h-auto sm:border-0 sm:bg-transparent sm:px-6">
      <SidebarTrigger className="sm:hidden" />
      
      <Breadcrumb className="hidden md:flex">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/">PymeWise</Link>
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
      <div className="relative ml-auto flex items-center gap-2 md:gap-4">
        
        <GlobalSearch />

        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                 <Button variant="outline" size="icon" className="relative h-9 w-9">
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-xs font-bold text-destructive-foreground">
                            {unreadCount}
                        </span>
                    )}
                    <span className="sr-only">Notificaciones</span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
                <Card className="border-0 shadow-none">
                    <CardHeader className="flex-row items-center justify-between p-4">
                        <CardTitle className="text-lg font-headline">Notificaciones</CardTitle>
                        {unreadCount > 0 && 
                          <Button variant="ghost" size="sm" onClick={markAllAsRead}>
                              <Check className="mr-2 h-4 w-4" /> Marcar como leídas
                          </Button>
                        }
                    </CardHeader>
                    <CardContent className="p-0">
                        {notifications.length > 0 ? (
                             <div className="max-h-96 overflow-y-auto">
                                {notifications.map(notification => (
                                    <div key={notification.id} className={`p-4 border-t ${notification.read ? 'opacity-60' : 'bg-accent/50'}`}>
                                        <p className="font-semibold text-sm">{notification.title}</p>
                                        <p className="text-sm text-muted-foreground">{notification.body}</p>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            {formatDistanceToNow(notification.createdAt.toDate(), { addSuffix: true, locale: es })}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                           <div className="p-4 text-center text-sm text-muted-foreground">
                                No tienes notificaciones nuevas.
                           </div>
                        )}
                    </CardContent>
                    <CardFooter className="p-2 border-t">
                        <Button variant="ghost" className="w-full" asChild>
                            <Link href="/dashboard/notifications">Ver todas las notificaciones</Link>
                        </Button>
                    </CardFooter>
                </Card>
            </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
            <DropdownMenuTrigger asChild>
            <Button
                variant="outline"
                size="icon"
                className="overflow-hidden rounded-full h-9 w-9"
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
