
"use client";

import { Landmark, AlertCircle, Banknote, CreditCard, Smartphone } from "lucide-react";
import { TreasuryAccount, TreasuryAccountInput } from "@/hooks/use-treasury-accounts";
import { useTreasuryAccounts } from "@/hooks/use-treasury-accounts";
import { DashboardPage } from "@/components/dashboard-page";
import { AccountForm } from "./account-form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function TreasuryPage() {
  const { accounts, loading, error, addAccount, updateAccount, deleteAccount } = useTreasuryAccounts();

  const handleAdd = (values: TreasuryAccountInput) => addAccount(values);
  const handleUpdate = (values: TreasuryAccountInput) => {
    if ('id' in values) {
      updateAccount((values as TreasuryAccount).id, values);
    }
  };

  const getAccountIcon = (type: TreasuryAccount['type']) => {
    switch (type) {
        case 'cash': return <Banknote className="h-4 w-4 text-emerald-500" />;
        case 'bank': return <Landmark className="h-4 w-4 text-blue-500" />;
        case 'virtual': return <Smartphone className="h-4 w-4 text-purple-500" />;
    }
  }

  const accountColumns = [
    { header: "Nombre", accessor: (acc: TreasuryAccount) => (
      <div className="flex items-center gap-2">
        {getAccountIcon(acc.type)}
        <span>{acc.name}</span>
        {acc.isDefault && <Badge variant="outline">Default</Badge>}
      </div>
    )},
    { header: "Tipo", accessor: (acc: TreasuryAccount) => acc.type, hiddenOnMobile: true },
    { header: "Saldo Actual", accessor: (acc: TreasuryAccount) => `$${acc.currentBalance.toFixed(2)}`, isNumeric: true },
  ];

  return (
    <div className="flex-1 space-y-4">
        <div className="flex items-center">
            <h1 className="text-lg font-semibold md:text-2xl font-headline">Tesorería</h1>
        </div>
        <Tabs defaultValue="accounts" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="accounts">Cuentas</TabsTrigger>
                <TabsTrigger value="cash-flow">Flujo de Caja</TabsTrigger>
            </TabsList>
            <TabsContent value="accounts">
                 <DashboardPage<TreasuryAccount>
                    pageTitle="Cuentas de Tesorería"
                    data={accounts}
                    columns={accountColumns}
                    loading={loading}
                    error={error}
                    onAdd={handleAdd}
                    onUpdate={handleUpdate}
                    onDelete={(account) => deleteAccount(account.id)}
                    FormComponent={AccountForm}
                    formDialogProps={{
                        title: { add: "Añadir Cuenta", edit: "Editar Cuenta" },
                        description: { add: "Define una nueva cuenta de efectivo, banco o virtual.", edit: "Modifica los detalles de la cuenta." },
                        className: "sm:max-w-lg"
                    }}
                    searchPlaceholder="Buscar por nombre..."
                    searchKey="name"
                    emptyState={{
                        Icon: Landmark,
                        title: "No tienes cuentas creadas.",
                        description: "Crea tu primera cuenta (ej: Caja, Banco) para empezar a registrar movimientos de dinero.",
                    }}
                />
            </TabsContent>
            <TabsContent value="cash-flow">
                <Card>
                    <CardHeader>
                        <CardTitle className="font-headline">Flujo de Caja</CardTitle>
                        <CardDescription>
                            Aquí verás un registro detallado de todos los ingresos y egresos de tu negocio.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                         <div className="h-48 flex items-center justify-center">
                            <p className="text-muted-foreground">Próximamente...</p>
                        </div>
                    </CardContent>
                </Card>
            </TabsContent>
        </Tabs>
    </div>
  );
}
