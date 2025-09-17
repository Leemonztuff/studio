
"use client";

import { use, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useProducts } from "@/hooks/use-products";
import { useSupplies } from "@/hooks/use-supplies";
import { useWarehouses, Warehouse } from "@/hooks/use-warehouses";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Inbox, Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import Image from "next/image";

interface StockItem {
  id: string;
  name: string;
  type: 'product' | 'supply';
  quantity: number;
  imageUrl?: string;
}

export default function WarehouseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const warehouseId = params.id as string;

  const { warehouses, loading: loadingWarehouses } = useWarehouses();
  const { products, loading: loadingProducts } = useProducts();
  const { supplies, loading: loadingSupplies } = useSupplies();
  
  const [warehouse, setWarehouse] = useState<Warehouse | null>(null);
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  
  const loading = loadingWarehouses || loadingProducts || loadingSupplies;

  useEffect(() => {
    if (loading || !warehouseId) return;

    const currentWarehouse = warehouses.find(w => w.id === warehouseId);
    if (!currentWarehouse) {
      // Maybe handle warehouse not found case, e.g., redirect
      return;
    }
    setWarehouse(currentWarehouse);

    const productStock = products
      .filter(p => p.stock && p.stock[warehouseId] > 0)
      .map(p => ({
        id: p.id,
        name: p.name,
        type: 'product' as const,
        quantity: p.stock![warehouseId],
        imageUrl: p.imageUrl
      }));

    const supplyStock = supplies
      .filter(s => s.stock && s.stock[warehouseId] > 0)
      .map(s => ({
        id: s.id,
        name: s.name,
        type: 'supply' as const,
        quantity: s.stock![warehouseId],
        imageUrl: s.imageUrl
      }));

    setStockItems([...productStock, ...supplyStock].sort((a, b) => a.name.localeCompare(b.name)));

  }, [loading, warehouses, products, supplies, warehouseId]);

  if (loading) {
    return (
        <div className="space-y-4">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-6 w-96" />
            <Card>
                <CardHeader><Skeleton className="h-6 w-48" /></CardHeader>
                <CardContent>
                    <div className="space-y-2">
                        {Array.from({length: 5}).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
  }

  if (!warehouse) {
    return (
      <div className="text-center">
        <h2 className="text-xl font-semibold">Almacén no encontrado</h2>
        <Button variant="link" asChild><Link href="/dashboard/logistics">Volver a Logística</Link></Button>
      </div>
    )
  }

  return (
    <>
        <div className="flex-1 space-y-4">
            <div className="flex items-center gap-4">
                <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => router.back()}>
                    <ArrowLeft className="h-4 w-4" />
                    <span className="sr-only">Volver</span>
                </Button>
                <h1 className="text-lg font-semibold md:text-2xl font-headline">
                    Inventario de: {warehouse.name}
                </h1>
            </div>
            <Card>
                <CardHeader>
                    <CardTitle>Stock Actual</CardTitle>
                    <CardDescription>
                        Lista de todos los productos e insumos disponibles en este almacén.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-[64px] hidden md:table-cell"></TableHead>
                                <TableHead>Nombre del Ítem</TableHead>
                                <TableHead>Tipo</TableHead>
                                <TableHead className="text-right">Cantidad</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {stockItems.length > 0 ? (
                                stockItems.map(item => (
                                    <TableRow key={item.id}>
                                        <TableCell className="hidden md:table-cell">
                                            <Image
                                                alt={item.name}
                                                className="aspect-square rounded-md object-cover"
                                                height="40"
                                                src={item.imageUrl || `https://picsum.photos/seed/${item.id}/40/40`}
                                                width="40"
                                            />
                                        </TableCell>
                                        <TableCell className="font-medium">{item.name}</TableCell>
                                        <TableCell>
                                            <Badge variant={item.type === 'product' ? 'secondary' : 'outline'}>
                                                {item.type === 'product' ? 'Producto' : 'Insumo'}
                                            </badge>
                                        </TableCell>
                                        <TableCell className="text-right font-mono">{item.quantity}</TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-24 text-center">
                                        <Inbox className="mx-auto h-8 w-8 text-muted-foreground" />
                                        <p className="mt-2 text-muted-foreground">Este almacén está vacío.</p>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    </>
  )
}
