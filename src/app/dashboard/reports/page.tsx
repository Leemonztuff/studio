import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import AiReportGenerator from "./ai-report-generator";
import { Bot } from "lucide-react";

export default function ReportsPage() {
  return (
    <div className="flex-1 space-y-4">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">Reportes Inteligentes</h2>
      </div>
      <Card>
        <CardHeader className="flex flex-row items-center gap-4">
          <div className="p-2 bg-primary/10 rounded-md">
            <Bot className="h-8 w-8 text-primary" />
          </div>
          <div>
            <CardTitle className="font-headline">Generador de Resumen de Ventas por IA</CardTitle>
            <CardDescription>
              Selecciona los parámetros para generar un resumen de ventas con inteligencia artificial.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <AiReportGenerator />
        </CardContent>
      </Card>
    </div>
  );
}
