
"use client";

import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Landmark, Banknote, Smartphone, Wallet } from "lucide-react";
import type { TreasuryAccount } from "@/hooks/use-treasury-accounts";

interface TreasuryBalancesProps {
    accounts: TreasuryAccount[];
    loading: boolean;
}

const getAccountIcon = (type: TreasuryAccount['type']) => {
    const className = "h-5 w-5 text-muted-foreground";
    switch (type) {
        case 'cash': return <Banknote className={className} />;
        case 'bank': return <Landmark className={className} />;
        case 'virtual': return <Smartphone className={className} />;
    }
}

const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
    }).format(amount);
}

export function TreasuryBalances({ accounts, loading }: TreasuryBalancesProps) {
    
    const totalBalance = accounts.reduce((acc, account) => acc + account.currentBalance, 0);

    return (
        <Card>
            <CardHeader>
                <CardTitle className="font-headline">Saldos de Tesorería</CardTitle>
                <CardDescription>
                    Balance total: {formatCurrency(totalBalance)}
                </CardDescription>
            </CardHeader>
            <CardContent>
               {loading ? (
                 <div className="space-y-4">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                 </div>
               ) : accounts.length > 0 ? (
                <div className="space-y-4">
                    {accounts.map(account => (
                        <div key={account.id} className="flex items-center">
                            {getAccountIcon(account.type)}
                            <div className="ml-4 space-y-1">
                                <p className="text-sm font-medium leading-none">{account.name}</p>
                                <p className="text-sm text-muted-foreground capitalize">{account.type}</p>
                            </div>
                            <div className="ml-auto font-medium">{formatCurrency(account.currentBalance)}</div>
                        </div>
                    ))}
                </div>
               ) : (
                <Alert>
                    <Wallet className="h-4 w-4"/>
                    <AlertTitle>No hay cuentas de tesorería.</AlertTitle>
                    <AlertDescription>Crea una cuenta para empezar a gestionar tu dinero.</AlertDescription>
                </Alert>
               )}
            </CardContent>
        </Card>
    );
}

