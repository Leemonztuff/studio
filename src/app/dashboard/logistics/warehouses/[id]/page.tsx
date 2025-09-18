
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useProducts } from "@/hooks/use-products";
import { useSupplies } from "@/hooks/use-supplies";
import { useWarehouses, Warehouse } from "@/hooks/use-warehouses";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Inbox, Link as LinkIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import Image from "next/image";
import { useCompany } from "@/hooks/use-company";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import jwt from 'jsonwebtoken';
import { add } from "date-fns";

interface StockItem {
  id: string;
  name: string;
  type: 'product' | 'supply';
  quantity: number;
  imageUrl?: string;
}

const JWT_SECRET = process.env.NEXT_PUBLIC_JWT_SECRET || 'your-default-secret';

export default function WarehouseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const warehouseId = params.id as string;
  const { activeCompany } = useCompany();
  const { toast } = useToast();

  const { warehouses, loading: loadingWarehouses } = useWarehouses();
  const { products, loading: loadingProducts } = useProducts();
  const { supplies, loading: loadingSupplies } = useSupplies();
  
  const [warehouse, setWarehouse] = useState<Warehouse | null>(null);
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [generatedLink, setGeneratedLink] = useState("");
  const [linkExpiry, setLinkExpiry] = useState("");
  
  const loading = loadingWarehouses || loadingProducts || loadingSupplies;

  useEffect(() => {
    if (loading || !warehouseId || warehouses.length === 0) return;

    const currentWarehouse = warehouses.find(w => w.id === warehouseId);
    if (!currentWarehouse) {
      setWarehouse(null);
      setStockItems([]);
      return;
    }
    setWarehouse(currentWarehouse);
    
    if(loadingProducts || loadingSupplies) return;

    const getStockForWarehouse = (items: (Product[] | Supply[]), type: 'product' | 'supply') => {
        return items
            .filter((item): item is Product | Supply => { 
                const stock = (item as Product).stock || (item as Supply).stock;
                if (type === 'product') {
                    const productStock = stock as Product['stock'];
                    return !!(productStock && productStock[warehouseId]);
                }
                const supplyStock = stock as Supply['stock'];
                return !!(supplyStock && supplyStock[warehouseId]);
            })
            .map((item): StockItem => {
                let quantity = 0;
                if (type === 'product') {
                    quantity = (item as Product).stock![warehouseId]?.physical || 0;
                } else {
                    quantity = (item as Supply).stock![warehouseId] || 0;
                }
                return {
                    id: item.id,
                    name: item.name,
                    type: type,
                    quantity: quantity,
                    imageUrl: item.imageUrl
                };
            });
    };

    const productStock = getStockForWarehouse(products, 'product');
    const supplyStock = getStockForWarehouse(supplies, 'supply');

    setStockItems([...productStock, ...supplyStock].sort((a, b) => a.name.localeCompare(b.name)));

  }, [loading, warehouses, products, supplies, warehouseId, loadingProducts, loadingSupplies]);

  const handleGenerateLink = () => {
    if (!activeCompany || !warehouseId) return;
    
    const token = jwt.sign({ companyId: activeCompany.id, warehouseId }, JWT_SECRET, { expiresIn: '1h' });
    const link = `${window.location.origin}/inventory/${activeCompany.id}/${warehouseId}?token=${token}`;
    setGeneratedLink(link);
    setLinkExpiry(add(new Date(), { hours: 1 }).toLocaleString());
    setIsLinkDialogOpen(true);
  };
  
  const handleCopyLink = () => {
    navigator.clipboard.writeText(generatedLink);
    toast({
        title: "¡Enlace Copiado!",
        description: "El enlace para el conteo de inventario ha sido copiado al portapapeles."
    });
  }


  if (loading && !warehouse) {
    return (
        <div className="space-y-4">
             <div className="flex items-center gap-4">
                <Skeleton className="h-7 w-7 rounded-full" />
                <Skeleton className="h-8 w-64" />
            </div>
            <Card>
                <CardHeader>
                    <Skeleton className="h-6 w-48" />
                    <Skeleton className="h-4 w-96" />
                </CardHeader>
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
      <div className="text-center py-10">
        <h2 className="text-xl font-semibold text-destructive">Almacén no encontrado</h2>
        <p className="text-muted-foreground">El almacén que buscas no existe o ha sido eliminado.</p>
        <Button variant="link" asChild className="mt-4">
            <Link href="/dashboard/logistics/warehouses">Volver a Almacenes</Link>
        </Button>
      </div>
    );
  }

  return (
    <>
    <div className="flex-1 space-y-4">
      <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => router.back()}>
              <ArrowLeft className="h-4 w-4" />
              <span className="sr-only">Volver</span>
          </Button>
          <div className="flex-1">
            <h1 className="text-lg font-semibold md:text-2xl font-headline">
                Inventario de: {warehouse.name}
            </h1>
          </div>
           <Button onClick={handleGenerateLink}>
                <LinkIcon className="mr-2 h-4 w-4" />
                Generar Link de Conteo
            </Button>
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
                          <TableHead className="text-right">Cantidad Física</TableHead>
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
                                      </Badge>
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
    
    <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
        <DialogContent className="sm:max-w-xl">
            <DialogHeader>
                <DialogTitle>Enlace de Conteo Público</DialogTitle>
                <DialogDescription>
                    Comparte este enlace con el personal encargado. El enlace es temporal y expirará en 1 hora ({linkExpiry}).
                </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
                 <div className="space-y-2">
                    <Label htmlFor="inventory-link">Enlace para Conteo</Label>
                    <Input id="inventory-link" readOnly value={generatedLink} />
                 </div>
                 <Button onClick={handleCopyLink} className="w-full">Copiar Enlace</Button>
            </div>
        </DialogContent>
    </Dialog>
    </>
  );
}
