
"use client";

import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import KpiCard from "@/components/kpi-card";
import { DollarSign, Users, CreditCard, Activity, AlertCircle, Warehouse, FileWarning } from "lucide-react";
import { useInvoices } from "@/hooks/use-invoices";
import { useClients } from "@/hooks/use-clients";
import React, { useMemo } from "react";
import { startOfMonth, isAfter, startOfToday, isBefore, endOfDay } from "date-fns";
import { useOrders } from "@/hooks/use-orders";
import { useTreasuryAccounts } from "@/hooks/use-treasury-accounts";
import { useInventoryAdjustments } from "@/hooks/use-inventory-adjustments";
import { useProducts } from "@/hooks/use-products";
import { useSupplies } from "@/hooks/use-supplies";
import { LatestOrders } from "./latest-orders";
import { ActionableAlerts } from "./actionable-alerts";
import { TreasuryBalances } from "./treasury-balances";
import { useCompany } from "@/hooks/use-company";
import { OnboardingGuide } from "./onboarding-guide";
import { useWarehouses } from "@/hooks/use-warehouses";


export default function DashboardPage() {
  const { activeCompany } = useCompany();
  const { invoices, loading: invoicesLoading } = useInvoices();
  const { clients, loading: clientsLoading } = useClients();
  const { orders, loading: ordersLoading } = useOrders();
  const { accounts, loading: accountsLoading } = useTreasuryAccounts();
  const { adjustments, loading: adjustmentsLoading } = useInventoryAdjustments();
  const { products, loading: productsLoading } = useProducts();
  const { supplies, loading: suppliesLoading } = useSupplies();
  const { warehouses, loading: warehousesLoading } = useWarehouses();


  const loading = invoicesLoading || clientsLoading || ordersLoading || accountsLoading || adjustmentsLoading || productsLoading || suppliesLoading || warehousesLoading;

  const showOnboarding = useMemo(() => {
    if (loading || !activeCompany) return false;
    return accounts.length === 0 && warehouses.length === 0;
  }, [loading, activeCompany, accounts, warehouses]);

  const dashboardData = useMemo(() => {
    if (loading) return {
      todayRevenue: 0,
      monthlyVat: 0,
      overdueInvoices: [],
      pendingAdjustments: [],
      lowStockItems: [],
    };

    const today = new Date();
    const startOfCurrentDay = startOfToday();
    const endOfCurrentDay = endOfDay(today);
    const startOfCurrentMonth = startOfMonth(today);

    const todayInvoices = invoices.filter(inv => {
        const invDate = inv.date.toDate();
        return isAfter(invDate, startOfCurrentDay) && isBefore(invDate, endOfCurrentDay);
    });
    
    const todayRevenue = todayInvoices.reduce((acc, inv) => acc + inv.total, 0);

    const monthlyInvoices = invoices.filter(inv => isAfter(inv.date.toDate(), startOfCurrentMonth));
    const monthlyVat = monthlyInvoices.reduce((acc, inv) => acc + inv.taxAmount, 0);

    const overdueInvoices = invoices.filter(inv => 
        (inv.status === 'pending' || inv.status === 'partially_paid') &&
        isBefore(inv.date.toDate(), startOfCurrentDay) // Simplified: due date is invoice date for now
    );

    const pendingAdjustments = adjustments.filter(adj => adj.status === 'pending_approval');
    
    const lowStockThreshold = 5;
    const lowStockItems = [
      ...products
        .filter(p => p.stockTracking && Object.values(p.stock || {}).reduce((sum, s) => sum + (s.physical - s.committed), 0) < lowStockThreshold)
        .map(p => ({id: p.id, name: p.name, stock: Object.values(p.stock || {}).reduce((sum, s) => sum + (s.physical - s.committed), 0)})),
      ...supplies
        .filter(s => s.stockTracking && Object.values(s.stock || {}).reduce((sum, n) => sum + n, 0) < lowStockThreshold)
        .map(s => ({id: s.id, name: s.name, stock: Object.values(s.stock || {}).reduce((sum, n) => sum + n, 0)}))
    ];
    
    return {
      todayRevenue,
      monthlyVat,
      overdueInvoices,
      pendingAdjustments,
      lowStockItems,
    }

  }, [invoices, adjustments, products, supplies, loading]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
    }).format(amount);
  }

  return (
    <>
    {showOnboarding && activeCompany && <OnboardingGuide companyName={activeCompany.name} />}
    <div className="grid gap-4 md:gap-8 lg:grid-cols-3">
      {/* Main Column */}
      <div className="grid auto-rows-max items-start gap-4 md:gap-8 lg:col-span-2">
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-2">
          <KpiCard
              title="Facturación del Día"
              amount={formatCurrency(dashboardData.todayRevenue)}
              description="Ventas facturadas hoy."
              icon={DollarSign}
              isLoading={loading}
          />
          <KpiCard
              title="IVA Acumulado (Mes)"
              amount={formatCurrency(dashboardData.monthlyVat)}
              description="Total de IVA en facturas de este mes."
              icon={CreditCard}
              isLoading={loading}
          />
        </div>
        
        <ActionableAlerts
          loading={loading}
          overdueInvoices={dashboardData.overdueInvoices}
          pendingAdjustments={dashboardData.pendingAdjustments}
          lowStockItems={dashboardData.lowStockItems}
        />

        <Card>
            <CardHeader>
                <CardTitle className="font-headline">Últimos Pedidos</CardTitle>
                 <CardDescription>
                    Los 5 pedidos más recientes registrados en el sistema.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <LatestOrders orders={orders.slice(0, 5)} loading={loading} />
            </CardContent>
        </Card>
      </div>

      {/* Side Column */}
      <div className="grid auto-rows-max items-start gap-4 md:gap-8 lg:col-span-1">
        <TreasuryBalances accounts={accounts} loading={loading} />
      </div>
    </div>
    </>
  );
}
