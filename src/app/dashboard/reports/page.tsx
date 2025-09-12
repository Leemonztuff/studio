import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import AiReportGenerator from "./ai-report-generator";

export default function ReportsPage() {
  return (
    <div className="flex-1 space-y-4">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">Generador de Reportes con IA</h2>
        <p className="text-muted-foreground">
            Usa la inteligencia artificial para generar resúmenes de ventas.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Configura tu Reporte de Ventas</CardTitle>
          <CardDescription>
            Selecciona los parámetros para generar un resumen de ventas automático. La IA analizará los datos y te dará los puntos clave.
          </CardDescription>
        </CardHeader>
        <CardContent>
            <AiReportGenerator />
        </CardContent>
      </Card>
    </div>
  );
}
