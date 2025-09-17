
"use client";

import { Box, Copy, PlusCircle } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ProductForm, ProductFormValues } from "./product-form";
import { useProducts, Product } from "@/hooks/use-products";
import { DashboardPage } from "@/components/dashboard-page";
import { useToast } from "@/hooks/use-toast";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

export default function ProductsPage() {
  const { products, loading, error, addProduct, updateProduct, deleteProduct } = useProducts();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleFormSubmit = async (isEditing: boolean, values: ProductFormValues, id?: string) => {
    setIsSubmitting(true);
    try {
      if (isEditing && id) {
        await updateProduct(id, values);
      } else {
        await addProduct(values);
      }
      return true; // Indicate success
    } catch (err) {
      console.error("Failed to submit product form:", err);
      return false; // Indicate failure
    } finally {
      setIsSubmitting(false);
    }
  };

  const productColumns = [
    {
      header: "Imagen",
      accessor: (p: Product) => (
        <Image
          alt={p.name}
          className="aspect-square rounded-md object-cover"
          height="40"
          src={p.imageUrl || "https://picsum.photos/seed/placeholder/40/40"}
          width="40"
          data-ai-hint="product image"
        />
      ),
      hiddenOnMobile: true,
    },
    { header: "Nombre", accessor: (p: Product) => p.name },
    {
      header: "Estado",
      accessor: (p: Product) => (
        <Badge variant={p.status === "active" ? "secondary" : "outline"}>
          {p.status === "active" ? "Activo" : "Archivado"}
        </Badge>
      ),
      hiddenOnMobile: true,
    },
    { header: "Precio", accessor: (p: Product) => `${(p.price || 0).toFixed(2)}`, isNumeric: true },
    { 
      header: "Stock Disponible", 
      accessor: (p: Product) => {
        if (!p.stockTracking) return "N/A";
        
        const totalStock = Object.values(p.stock || {}).reduce((acc, val) => {
          acc.physical += val.physical || 0;
          acc.committed += val.committed || 0;
          return acc;
        }, { physical: 0, committed: 0 });

        const available = totalStock.physical - totalStock.committed;

        return (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <span className="font-medium">{available}</span>
              </TooltipTrigger>
              <TooltipContent>
                <p>Físico: {totalStock.physical}</p>
                <p>Comprometido: {totalStock.committed}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        );
      }, 
      isNumeric: true, 
      hiddenOnMobile: true 
    },
    { header: "Tipo", accessor: (p: Product) => p.type === "product" ? "Producto" : "Servicio", hiddenOnMobile: true },
  ];

  const handleAdd = (values: ProductFormValues) => handleFormSubmit(false, values);
  const handleUpdate = (values: ProductFormValues) => {
    if ('id' in values) {
       return handleFormSubmit(true, values, (values as Product).id);
    }
    return Promise.resolve(false);
  };
  
  return (
    <DashboardPage<Product>
      pageTitle="Productos"
      data={products}
      columns={productColumns}
      loading={loading}
      error={error}
      onAdd={handleAdd}
      onUpdate={handleUpdate}
      onDelete={(product) => deleteProduct(product.id)}
      FormComponent={ProductForm}
      formDialogProps={{
        title: { add: "Añadir Producto", edit: "Editar Producto" },
        description: { add: "Completa los datos para crear un nuevo producto o servicio.", edit: "Modifica los datos del producto o servicio." },
        className: "sm:max-w-xl max-h-[90vh] flex flex-col"
      }}
      searchPlaceholder="Buscar por nombre..."
      searchKey="name"
      emptyState={{
        Icon: Box,
        title: "No hay productos todavía.",
        description: "Comienza a construir tu catálogo haciendo clic en 'Añadir Producto'.",
      }}
    />
  );
}
