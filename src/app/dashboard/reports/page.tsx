import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function ReportsPage() {
  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">Reportes</h2>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Próximamente</CardTitle>
          <CardDescription>
            El módulo de reportes está en construcción. Aquí podrás visualizar análisis detallados de tu negocio.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p>Algunos de los reportes que estarán disponibles:</p>
          <ul className="list-disc pl-5 mt-2 text-sm text-muted-foreground">
            <li>Reporte de Ventas por Período</li>
            <li>Productos Más Vendidos</li>
            <li>Análisis de Rentabilidad</li>
            <li>Flujo de Caja</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
