'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
} from 'lucide-react';

import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
} from '@/components/ui/sidebar';

const menuItems = [
  { href: '/dashboard', label: 'Dashboard', icon: Home },
  { href: '/dashboard/orders', label: 'Notas de Pedido', icon: FileText },
  { href: '/dashboard/proformas', label: 'Facturas Proforma', icon: Receipt },
  { href: '/dashboard/delivery-notes', label: 'Remitos', icon: Rocket },
  { href: '/dashboard/invoices', label: 'Facturas de Venta', icon: Receipt },
  { href: '/dashboard/receipts', label: 'Recibos', icon: ClipboardCheck },
  { href: '/dashboard/purchases', label: 'Compras', icon: ShoppingCartIcon },
  { href: '/dashboard/expenses', label: 'Gastos', icon: CreditCard },
  { href: '/dashboard/products', label: 'Productos', icon: Package },
  { href: '/dashboard/clients', label: 'Clientes', icon: Users },
  { href: '/dashboard/suppliers', label: 'Proveedores', icon: Truck },
  { href: '/dashboard/carriers', label: 'Transportistas', icon: Truck },
  { href: '/dashboard/covenants', label: 'Convenios', icon: Handshake },
  { href: '/dashboard/pricelists', label: 'Listas de Precios', icon: ListRestart },
  { href: '/dashboard/reports', label: 'Reportes', icon: LineChart },
];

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
          {menuItems.map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith(item.href) && (item.href === '/dashboard' ? pathname === item.href : true)}
                tooltip={item.label}
              >
                <Link href={item.href}>
                  <item.icon />
                  <span>{item.label}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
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
