
"use client";

import { useCashFlow, CashFlowEntry } from "@/hooks/use-cash-flow";
import { useTreasuryAccounts } from "@/hooks/use-treasury-accounts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, ArrowDownCircle, ArrowUpCircle } from "lucide-react";
import { format } from "date-fns";
import { useMemo } from "react";

export function CashFlowList() {
  const { entries, loading: loadingEntries, error } = useCashFlow();
  const { accounts, loading: loadingAccounts } = useTreasuryAccounts();
  
  const loading = loadingEntries || loadingAccounts;

  const entriesWithAccountNames = useMemo(() => {
    if (loading) return [];
    return entries.map(entry => {
      const account = accounts.find(acc => acc.id === entry.treasuryAccountId);
      return {
        ...entry,
        treasuryAccountName: account?.name || "Cuenta Desconocida",
      };
    });
  }, [entries, accounts, loading]);

  const renderContent = () => {
    if (loading) {
      return Array.from({ length: 5 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-5 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-16" /></TableCell>
          <TableCell><Skeleton className="h-5 w-48" /></TableCell>
          <TableCell><Skeleton className="h-5 w-32" /></TableCell>
          <TableCell className="text-right"><Skeleton className="h-5 w-20 ml-auto" /></TableCell>
        </TableRow>
      ));
    }

    if (error) {
      return (
        <TableRow>
          <TableCell colSpan={5} className="h-24 text-center">
            <Alert variant="destructive" className="max-w-md mx-auto">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Error al cargar datos</AlertTitle>
              <AlertDescription>No se pudo cargar el flujo de caja.</AlertDescription>
            </Alert>
          </TableCell>
        </TableRow>
      );
    }

    if (entriesWithAccountNames.length === 0) {
      return (
        <TableRow>
          <TableCell colSpan={5} className="h-24 text-center">
            <Alert>
              <AlertTitle>No hay movimientos registrados.</AlertTitle>
              <AlertDescription>
                Crea una venta, compra o gasto para ver el flujo de caja.
              </AlertDescription>
            </Alert>
          </TableCell>
        </TableRow>
      );
    }

    return entriesWithAccountNames.map((entry) => (
      <TableRow key={entry.id}>
        <TableCell>{format(entry.date.toDate(), 'dd/MM/yyyy')}</TableCell>
        <TableCell>
          {entry.type === 'income' ? (
            <ArrowUpCircle className="h-5 w-5 text-emerald-500" />
          ) : (
            <ArrowDownCircle className="h-5 w-5 text-red-500" />
          )}
        </TableCell>
        <TableCell>{entry.description}</TableCell>
        <TableCell className="hidden md:table-cell">{entry.treasuryAccountName}</TableCell>
        <TableCell className={`text-right font-medium ${entry.type === 'expense' ? 'text-red-600' : ''}`}>
          {entry.type === 'expense' ? '-' : ''}${entry.amount.toFixed(2)}
        </TableCell>
      </TableRow>
    ));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-headline">Flujo de Caja</CardTitle>
        <CardDescription>
          Registro detallado de todos los ingresos y egresos de tu negocio.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead className="hidden md:table-cell">Cuenta</TableHead>
              <TableHead className="text-right">Monto</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {renderContent()}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
