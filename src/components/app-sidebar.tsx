
"use client";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import {
  Home,
  Users,
  Package,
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
  Warehouse,
  Building,
  ChevronsUpDown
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCompany } from '@/hooks/use-company';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';

const mainMenuItems = [
  { href: '/dashboard', label: 'Dashboard', icon: Home },
  { href: '/dashboard/notifications', label: 'Notificaciones', icon: Bell },
  { href: '/dashboard/reports', label: 'Reportes', icon: LineChart },
];

const salesGroup = {
  label: 'Ventas',
  icon: Store,
  roles: ['admin', 'salesperson'],
  items: [
    { href: '/dashboard/orders', label: 'Notas de Pedido', icon: FileText },
    { href: '/dashboard/proformas', label: 'Facturas Proforma', icon: Receipt },
    { href: '/dashboard/invoices', label: 'Facturas', icon: Receipt },
    { href: '/dashboard/receipts', label: 'Recibos', icon: ClipboardCheck },
  ]
};

const shippingGroup = {
    label: 'Envíos',
    icon: Rocket,
    href: '/dashboard/shipping',
    roles: ['admin', 'operator'],
    items: [
        { href: '/dashboard/delivery-notes', label: 'Remitos', icon: FileText },
        { href: '/dashboard/carriers', label: 'Transportistas', icon: Truck },
    ]
}

const warehouseGroup = {
    label: 'Gestión de Almacén',
    icon: Warehouse,
    href: '/dashboard/warehouse',
    roles: ['admin', 'operator'],
    items: [
        { href: '/dashboard/logistics/warehouses', label: 'Almacenes', icon: Warehouse },
        { href: '/dashboard/inventory-adjustments', label: 'Ajustes de Inventario', icon: Columns3 },
        { href: '/dashboard/work-orders', label: 'Órdenes de Trabajo', icon: Factory },
        { href: '/dashboard/production-tracking', label: 'Seguimiento Producción', icon: Columns3 },
    ]
}

const treasuryGroup = {
    label: 'Tesorería',
    icon: Landmark,
    href: '/dashboard/treasury',
    roles: ['admin', 'accountant'],
    items: [
        { href: '/dashboard/treasury', label: 'Cuentas y Movimientos', icon: Wallet },
    ]
};

const catalogGroup = {
    label: 'Catálogo',
    icon: BookCopy,
    roles: ['admin', 'salesperson'],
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
    roles: ['admin', 'salesperson'],
    items: [
        { href: '/dashboard/clients', label: 'Clientes', icon: Users },
        { href: '/dashboard/suppliers', label: 'Proveedores', icon: Truck },
    ]
};

const expensesGroup = {
    label: 'Egresos',
    icon: Wallet,
    roles: ['admin', 'accountant'],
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

const hasPermission = (activeRole: string | null, allowedRoles?: string[]) => {
    if (!allowedRoles) return true; // If no roles are specified, it's public
    if (!activeRole) return false;
    return allowedRoles.includes(activeRole);
}

const CompanySelector = () => {
    const { activeCompany, companies, setActiveCompany, loading: companyLoading } = useCompany();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="w-full justify-center group-data-[collapsible=icon]:w-auto group-data-[collapsible=icon]:h-auto group-data-[collapsible=icon]:p-2 h-auto p-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
                    {companyLoading ? <Skeleton className="h-5 w-full" /> : 
                    activeCompany ? (
                        <>
                            <Building className="h-5 w-5" />
                            <span className="truncate group-data-[collapsible=icon]:hidden ml-2">{activeCompany.name}</span>
                        </>
                    ) : "Seleccionar Empresa"}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50 group-data-[collapsible=icon]:hidden" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" side="right" align="start">
                <DropdownMenuLabel>Mis Empresas</DropdownMenuLabel>
                {companies.map(company => (
                    <DropdownMenuItem key={company.id} onSelect={() => setActiveCompany(company.id)}>
                        {company.name}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export default function AppSidebar() {
  const pathname = usePathname();
  const { activeRole } = useCompany();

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
          {mainMenuItems.map((item) => hasPermission(activeRole, (item as any).roles) && (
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
          {hasPermission(activeRole, treasuryGroup.roles) && (
             <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={pathname.startsWith(treasuryGroup.href)} tooltip={treasuryGroup.label}>
                    <Link href={treasuryGroup.href}>
                        <treasuryGroup.icon />
                        <span>{treasuryGroup.label}</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          {hasPermission(activeRole, salesGroup.roles) && <SidebarMenuItem><NavGroup group={salesGroup} pathname={pathname} /></SidebarMenuItem>}
          {hasPermission(activeRole, shippingGroup.roles) && (
             <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={pathname.startsWith(shippingGroup.href)} tooltip={shippingGroup.label}>
                    <Link href={shippingGroup.href}>
                        <shippingGroup.icon />
                        <span>{shippingGroup.label}</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
          )}
           {hasPermission(activeRole, warehouseGroup.roles) && (
             <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={pathname.startsWith(warehouseGroup.href)} tooltip={warehouseGroup.label}>
                    <Link href={warehouseGroup.href}>
                        <warehouseGroup.icon />
                        <span>{warehouseGroup.label}</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          {hasPermission(activeRole, catalogGroup.roles) && <SidebarMenuItem><NavGroup group={catalogGroup} pathname={pathname} /></SidebarMenuItem>}
          {hasPermission(activeRole, contactsGroup.roles) && <SidebarMenuItem><NavGroup group={contactsGroup} pathname={pathname} /></SidebarMenuItem>}
          {hasPermission(activeRole, expensesGroup.roles) && <SidebarMenuItem><NavGroup group={expensesGroup} pathname={pathname} /></SidebarMenuItem>}

        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
            <SidebarMenuItem>
                <CompanySelector />
            </SidebarMenuItem>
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
