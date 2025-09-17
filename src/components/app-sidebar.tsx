
"use client";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import {
  Home,
  Users,
  Package,
  ShoppingCart,
  LineChart,
  Briefcase,
  Settings,
  Truck,
  FileText,
  Rocket,
  Receipt,
  ShoppingCartIcon,
  CreditCard,
  Handshake,
  ListRestart,
  ClipboardCheck,
  ChevronDown,
  Contact,
  BookCopy,
  Store,
  Wallet,
  Factory,
  Columns3,
  FlaskConical,
  Landmark,
  Bell,
} from 'lucide-react';

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
} from '@/components/ui/sidebar';

const mainMenuItems = [
  { href: '/dashboard', label: 'Dashboard', icon: Home },
  { href: '/dashboard/logistics', label: 'Logística', icon: Rocket },
  { href: '/dashboard/notifications', label: 'Notificaciones', icon: Bell },
  { href: '/dashboard/reports', label: 'Reportes', icon: LineChart },
];

const salesGroup = {
  label: 'Ventas',
  icon: Store,
  items: [
    { href: '/dashboard/orders', label: 'Notas de Pedido', icon: FileText },
    { href: '/dashboard/proformas', label: 'Facturas Proforma', icon: Receipt },
    { href: '/dashboard/invoices', label: 'Facturas', icon: Receipt },
    { href: '/dashboard/receipts', label: 'Recibos', icon: ClipboardCheck },
  ]
};

const treasuryGroup = {
    label: 'Tesorería',
    icon: Landmark,
    items: [
        { href: '/dashboard/treasury', label: 'Cuentas y Movimientos', icon: Wallet },
    ]
};

const productionGroup = {
    label: 'Producción',
    icon: Factory,
    items: [
        { href: '/dashboard/work-orders', label: 'Órdenes de Trabajo', icon: Factory },
        { href: '/dashboard/production-tracking', label: 'Seguimiento', icon: Columns3 },
    ]
};

const catalogGroup = {
    label: 'Catálogo',
    icon: BookCopy,
    items: [
        { href: '/dashboard/products', label: 'Productos', icon: Package },
        { href: '/dashboard/supplies', label: 'Insumos', icon: FlaskConical },
        { href: '/dashboard/pricelists', label: 'Listas de Precios', icon: ListRestart },
        { href: '/dashboard/covenants', label: 'Convenios', icon: Handshake },
    ]
};

const contactsGroup = {
    label: 'Contactos',
    icon: Contact,
    items: [
        { href: '/dashboard/clients', label: 'Clientes', icon: Users },
        { href: '/dashboard/suppliers', label: 'Proveedores', icon: Truck },
    ]
};

const expensesGroup = {
    label: 'Egresos',
    icon: Wallet,
    items: [
        { href: '/dashboard/purchases', label: 'Compras', icon: ShoppingCartIcon },
        { href: '/dashboard/expenses', label: 'Gastos', icon: CreditCard },
    ]
};


const NavGroup = ({ group, pathname }: { group: any, pathname: string }) => {
  const isActive = group.items.some((item: any) => pathname.startsWith(item.href));
  const [isOpen, setIsOpen] = React.useState(isActive);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="w-full">
      <CollapsibleTrigger asChild>
         <SidebarMenuButton variant="ghost" className="w-full justify-between">
            <div className="flex items-center gap-2">
                <group.icon/>
                <span>{group.label}</span>
            </div>
            <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </SidebarMenuButton>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SidebarMenu className="pl-6 py-1 space-y-1 border-l-2 border-border/50 ml-4">
            {group.items.map((item: any) => (
                <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                        asChild
                        size="sm"
                        variant="ghost"
                        isActive={pathname.startsWith(item.href)}
                        tooltip={item.label}
                    >
                        <Link href={item.href}>
                            <item.icon/>
                            <span>{item.label}</span>
                        </Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            ))}
        </SidebarMenu>
      </CollapsibleContent>
    </Collapsible>
  )
}

export default function AppSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar side="left" collapsible="icon">
      <SidebarHeader className="p-4 justify-center">
        <Link href="/dashboard" className="flex items-center gap-2 font-bold text-lg font-headline text-sidebar-foreground">
          <Briefcase className="h-6 w-6 shrink-0" />
          <span className="group-data-[collapsible=icon]:hidden">PymeWise</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {mainMenuItems.map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                asChild
                isActive={pathname === item.href}
                tooltip={item.label}
              >
                <Link href={item.href}>
                  <item.icon />
                  <span>{item.label}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
          <SidebarMenuItem>
            <NavGroup group={treasuryGroup} pathname={pathname} />
          </SidebarMenuItem>
          <SidebarMenuItem>
            <NavGroup group={salesGroup} pathname={pathname} />
          </SidebarMenuItem>
           <SidebarMenuItem>
            <NavGroup group={productionGroup} pathname={pathname} />
          </SidebarMenuItem>
          <SidebarMenuItem>
            <NavGroup group={catalogGroup} pathname={pathname} />
          </SidebarMenuItem>
           <SidebarMenuItem>
            <NavGroup group={contactsGroup} pathname={pathname} />
          </SidebarMenuItem>
           <SidebarMenuItem>
            <NavGroup group={expensesGroup} pathname={pathname} />
          </SidebarMenuItem>

        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
            <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Ajustes" isActive={pathname.startsWith('/dashboard/settings')}>
                    <Link href="/dashboard/settings">
                        <Settings />
                        <span>Ajustes</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
