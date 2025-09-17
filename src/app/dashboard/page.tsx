
"use client";

import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import KpiCard from "@/components/kpi-card";
import { DollarSign, Users, CreditCard, Activity } from "lucide-react";
import RecentSales from "@/components/recent-sales";
import SalesChart from "@/components/sales-chart";
import { useInvoices } from "@/hooks/use-invoices";
import { useClients } from "@/hooks/use-clients";
import { useMemo } from "react";
import { startOfMonth, isAfter } from "date-fns";

export default function DashboardPage() {
  const { invoices, loading: invoicesLoading } = useInvoices();
  const { clients, loading: clientsLoading } = useClients();
  const loading = invoicesLoading || clientsLoading;

  const kpiData = useMemo(() => {
    if (loading) return {
      totalRevenue: 0,
      totalRevenueChange: 0,
      newClients: 0,
      newClientsChange: 0,
      salesThisMonth: 0,
      salesThisMonthChange: 0,
    };

    const now = new Date();
    const startOfCurrentMonth = startOfMonth(now);
    const startOfLastMonth = startOfMonth(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    
    // Total Revenue
    const totalRevenue = invoices
      .filter(inv => inv.status === 'paid')
      .reduce((acc, inv) => acc + inv.total, 0);
    
    // New Clients
    const newClientsThisMonth = clients.filter(c => isAfter(c.createdAt.toDate(), startOfCurrentMonth)).length;

    // Sales this Month
    const salesThisMonth = invoices
      .filter(inv => inv.status === 'paid' && isAfter(inv.date.toDate(), startOfCurrentMonth))
      .reduce((acc, inv) => acc + inv.total, 0);

    return {
      totalRevenue,
      newClients: newClientsThisMonth,
      salesThisMonth,
      // Change percentages are placeholders for now
      totalRevenueChange: 20.1, 
      newClientsChange: 180.1,
      salesThisMonthChange: 19,
    }

  }, [invoices, clients, loading]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
    }).format(amount);
  }

  return (
    <div className="grid gap-4 md:gap-8 lg:grid-cols-3">
      {/* Main Column */}
      <div className="grid auto-rows-max items-start gap-4 md:gap-8 lg:col-span-2">
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          <KpiCard
              title="Ventas Totales"
              amount={formatCurrency(kpiData.totalRevenue)}
              description={`+${kpiData.totalRevenueChange}% desde el mes pasado`}
              icon={DollarSign}
              isLoading={loading}
          />
          <KpiCard
              title="Nuevos Clientes (Mes)"
              amount={`+${kpiData.newClients}`}
              description={`+${kpiData.newClientsChange}% desde el mes pasado`}
              icon={Users}
              isLoading={loading}
          />
          <KpiCard
              title="Ventas este Mes"
              amount={formatCurrency(kpiData.salesThisMonth)}
              description={`+${kpiData.salesThisMonthChange}% desde el mes pasado`}
              icon={CreditCard}
              isLoading={loading}
          />
          <KpiCard
              title="Tasa de Actividad"
              amount="+573"
              description="+201 desde la semana pasada"
              icon={Activity}
              isLoading={loading}
          />
        </div>
        <Card>
            <CardHeader>
                <CardTitle className="font-headline">Resumen de Ventas</CardTitle>
            </CardHeader>
            <CardContent>
                <SalesChart />
            </CardContent>
        </Card>
      </div>

      {/* Side Column */}
      <div className="grid auto-rows-max items-start gap-4 md:gap-8 lg:col-span-1">
        <Card>
            <CardHeader>
                <CardTitle className="font-headline">Clientes Recientes</CardTitle>
                <CardDescription>
                    {clients.length} clientes en total.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <RecentSales clients={clients.slice(0, 5)} loading={loading} />
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
