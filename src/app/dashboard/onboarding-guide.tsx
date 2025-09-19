"use client";

import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Circle, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useCompany } from "@/hooks/use-company";
import { useTreasuryAccounts } from "@/hooks/use-treasury-accounts";
import { useWarehouses } from "@/hooks/use-warehouses";
import { useProducts } from "@/hooks/use-products";
import { Progress } from "@/components/ui/progress";

interface OnboardingGuideProps {
    companyName: string;
}

export function OnboardingGuide({ companyName }: OnboardingGuideProps) {
    const { activeCompany } = useCompany();
    const { accounts } = useTreasuryAccounts();
    const { warehouses } = useWarehouses();
    const { products } = useProducts();

    const hasCompanyInfo = !!(activeCompany?.taxId && activeCompany.address);
    const hasTreasuryAccount = accounts.length > 0;
    const hasWarehouse = warehouses.length > 0;
    const hasProduct = products.length > 0;

    const steps = [
        { name: "Completa la Info de tu Empresa", completed: hasCompanyInfo, href: "/dashboard/settings" },
        { name: "Crea tu primera Cuenta de Tesorería", completed: hasTreasuryAccount, href: "/dashboard/treasury" },
        { name: "Crea tu primer Almacén", completed: hasWarehouse, href: "/dashboard/warehouse" },
        { name: "Añade tu primer Producto", completed: hasProduct, href: "/dashboard/products" },
    ];

    const completedSteps = steps.filter(step => step.completed).length;
    const progress = (completedSteps / steps.length) * 100;
    
    return (
        <Card className="mb-4 bg-gradient-to-br from-primary/5 to-transparent border-primary/20">
            <CardHeader>
                <CardTitle className="font-headline text-xl">¡Bienvenido a PymeWise, {companyName}!</CardTitle>
                <CardDescription>Sigue estos pasos para configurar tu empresa y empezar a gestionar tu negocio.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex items-center gap-4 mb-4">
                    <Progress value={progress} className="w-full" />
                    <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">{completedSteps} de {steps.length}</span>
                </div>

                <div className="space-y-3">
                    {steps.map((step, index) => (
                        <Card key={index} className={`transition-all ${step.completed ? 'bg-emerald-50/50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800' : ''}`}>
                            <CardContent className="p-3 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    {step.completed ? <CheckCircle2 className="h-5 w-5 text-emerald-500" /> : <Circle className="h-5 w-5 text-muted-foreground" />}
                                    <span className={`font-medium ${step.completed ? 'text-emerald-900 dark:text-emerald-200' : ''}`}>{step.name}</span>
                                </div>
                                {!step.completed && (
                                    <Button size="sm" variant="ghost" asChild>
                                        <Link href={step.href}>
                                            Completar <ArrowRight className="ml-2 h-4 w-4"/>
                                        </Link>
                                    </Button>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}
