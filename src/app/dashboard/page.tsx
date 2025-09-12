import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import KpiCard from "@/components/kpi-card";
import { DollarSign, Users, CreditCard, Activity } from "lucide-react";
import RecentSales from "@/components/recent-sales";
import SalesChart from "@/components/sales-chart";

export default function DashboardPage() {
  return (
    <div className="grid auto-rows-max items-start gap-4 md:gap-8 lg:col-span-2">
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        <KpiCard
            title="Ventas Totales"
            amount="$45,231.89"
            description="+20.1% desde el mes pasado"
            icon={DollarSign}
        />
        <KpiCard
            title="Nuevos Clientes"
            amount="+2350"
            description="+180.1% desde el mes pasado"
            icon={Users}
        />
        <KpiCard
            title="Ventas este Mes"
            amount="+12,234"
            description="+19% desde el mes pasado"
            icon={CreditCard}
        />
        <KpiCard
            title="Tasa de Actividad"
            amount="+573"
            description="+201 desde la semana pasada"
            icon={Activity}
        />
      </div>
      <div className="grid gap-4 md:gap-8 lg:grid-cols-2">
        <Card className="lg:col-span-1 xl:col-span-1">
            <CardHeader>
                <CardTitle className="font-headline">Resumen de Ventas</CardTitle>
            </CardHeader>
            <CardContent>
                <SalesChart />
            </CardContent>
        </Card>
        <Card>
            <CardHeader>
                <CardTitle className="font-headline">Ventas Recientes</CardTitle>
                <CardDescription>
                    Se realizaron 265 ventas este mes.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <RecentSales />
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
