
"use client";

import { PlusCircle, File, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductForm, ProductFormValues } from "./product-form";
import { useProducts, Product } from "@/hooks/use-products";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Box } from "lucide-react";


export default function ProductsPage() {
  const { products, loading, addProduct, updateProduct, deleteProduct } = useProducts();
  const [open, setOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const handleOpenDialog = (product?: Product) => {
    setEditingProduct(product || null);
    setOpen(true);
  };

  const handleFormSubmit = async (values: ProductFormValues) => {
    if (editingProduct) {
      await updateProduct(editingProduct.id, values);
    } else {
      await addProduct(values);
    }
    setOpen(false);
    setEditingProduct(null);
  };

  const handleDelete = async (productId: string) => {
    // Optional: Add a confirmation dialog before deleting
    await deleteProduct(productId);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <div className="flex items-center">
            <div className="ml-auto flex items-center gap-2">
                <Button size="sm" variant="outline" className="h-8 gap-1">
                    <File className="h-3.5 w-3.5" />
                    <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                    Exportar
                    </span>
                </Button>
                <DialogTrigger asChild>
                    <Button size="sm" className="h-8 gap-1" onClick={() => handleOpenDialog()}>
                        <PlusCircle className="h-3.5 w-3.5" />
                        <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                        Añadir Producto
                        </span>
                    </Button>
                </DialogTrigger>
            </div>
        </div>
        <Card>
            <CardHeader>
            <CardTitle className="font-headline">Productos y Servicios</CardTitle>
            <CardDescription>
                Gestiona tus productos y servicios, incluyendo precios y stock.
            </CardDescription>
            </CardHeader>
            <CardContent>
            <Table>
                <TableHeader>
                <TableRow>
                    <TableHead className="hidden w-[100px] sm:table-cell">
                    <span className="sr-only">Imagen</span>
                    </TableHead>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Precio</TableHead>
                    <TableHead className="hidden md:table-cell">Stock</TableHead>
                    <TableHead className="hidden md:table-cell">Tipo</TableHead>
                    <TableHead>
                        <span className="sr-only">Acciones</span>
                    </TableHead>
                </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell className="hidden sm:table-cell">
                          <Skeleton className="aspect-square w-[64px] rounded-md" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-5 w-32" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-5 w-20" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-5 w-16" />
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <Skeleton className="h-5 w-12" />
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <Skeleton className="h-5 w-24" />
                        </TableCell>
                        <TableCell>
                           <Skeleton className="h-5 w-8" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : products.length > 0 ? (
                    products.map((product) => (
                        <TableRow key={product.id}>
                            <TableCell className="hidden sm:table-cell">
                            <Image
                                alt={product.name}
                                className="aspect-square rounded-md object-cover"
                                height="64"
                                src={product.imageUrl || "https://picsum.photos/seed/placeholder/64/64"}
                                width="64"
                                data-ai-hint="product image"
                            />
                            </TableCell>
                            <TableCell className="font-medium">{product.name}</TableCell>
                            <TableCell>
                            <Badge variant={product.status === "active" ? "secondary" : "outline"}>
                                {product.status === "active" ? "Activo" : "Archivado"}
                            </Badge>
                            </TableCell>
                            <TableCell>${product.price.toFixed(2)}</TableCell>
                            <TableCell className="hidden md:table-cell">
                            {product.stockTracking ? product.stock : "N/A"}
                            </TableCell>
                            <TableCell className="hidden md:table-cell capitalize">
                            {product.type === "product" ? "Producto" : "Servicio"}
                            </TableCell>
                            <TableCell>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                    <Button aria-haspopup="true" size="icon" variant="ghost">
                                        <MoreHorizontal className="h-4 w-4" />
                                        <span className="sr-only">Toggle menu</span>
                                    </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                                    <DropdownMenuItem onClick={() => handleOpenDialog(product)}>
                                        <Pencil className="mr-2 h-4 w-4"/>
                                        Editar
                                    </DropdownMenuItem>
                                    <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(product.id)}>
                                        <Trash2 className="mr-2 h-4 w-4"/>
                                        Eliminar
                                    </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </TableCell>
                        </TableRow>
                    ))
                  ) : (
                    <TableRow>
                        <TableCell colSpan={7} className="h-24 text-center">
                             <Alert className="max-w-md mx-auto">
                                <Box className="h-4 w-4" />
                                <AlertTitle>No hay productos todavía.</AlertTitle>
                                <AlertDescription>
                                    Comienza a construir tu catálogo haciendo clic en "Añadir Producto".
                                </AlertDescription>
                            </Alert>
                        </TableCell>
                    </TableRow>
                  )}
                </TableBody>
            </Table>
            </CardContent>
             <CardFooter>
              <div className="text-xs text-muted-foreground">
                Mostrando <strong>{products.length}</strong> de <strong>{products.length}</strong> productos
              </div>
            </CardFooter>
        </Card>
        
        <DialogContent className="sm:max-w-[480px]">
            <DialogHeader>
                <DialogTitle className="font-headline">{editingProduct ? "Editar Producto/Servicio" : "Crear Nuevo Producto/Servicio"}</DialogTitle>
            </DialogHeader>
            <ProductForm
                onSubmit={handleFormSubmit}
                defaultValues={editingProduct}
                isSaving={loading}
            />
        </DialogContent>
      </Dialog>
    </>
  );
}

    