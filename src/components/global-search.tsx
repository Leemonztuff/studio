"use client"

import * as React from "react"
import { useRouter } from "next/navigation";
import {
  File,
  Search,
  Users,
  Package,
  Truck
} from "lucide-react"

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Button } from "./ui/button";
import { useClients } from "@/hooks/use-clients";
import { useProducts } from "@/hooks/use-products";
import { useSuppliers } from "@/hooks/use-suppliers";


export function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false)
  const { clients } = useClients();
  const { products } = useProducts();
  const { suppliers } = useSuppliers();

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }

    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  const handleSelect = (path: string) => {
    router.push(path);
    setOpen(false);
  }

  return (
    <>
      <Button
        variant="outline"
        className="h-9 w-full justify-start text-sm text-muted-foreground sm:pr-12 md:w-40 lg:w-64"
        onClick={() => setOpen(true)}
      >
        <Search className="h-4 w-4 mr-2" />
        <span className="hidden lg:inline-flex">Buscar...</span>
        <span className="inline-flex lg:hidden">Buscar...</span>
        <kbd className="pointer-events-none absolute right-[0.3rem] top-[0.3rem] hidden h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 sm:flex">
          <span className="text-xs">⌘</span>K
        </kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Busca clientes, productos, proveedores..." />
        <CommandList>
          <CommandEmpty>No se encontraron resultados.</CommandEmpty>
          <CommandGroup heading="Clientes">
            {clients.map(client => (
                <CommandItem key={client.id} onSelect={() => handleSelect(`/dashboard/clients?highlight=${client.id}`)}>
                    <Users className="mr-2 h-4 w-4" />
                    <span>{client.name}</span>
                </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Productos">
             {products.map(product => (
                <CommandItem key={product.id} onSelect={() => handleSelect(`/dashboard/products?highlight=${product.id}`)}>
                    <Package className="mr-2 h-4 w-4" />
                    <span>{product.name}</span>
                </CommandItem>
            ))}
          </CommandGroup>
           <CommandGroup heading="Proveedores">
             {suppliers.map(supplier => (
                <CommandItem key={supplier.id} onSelect={() => handleSelect(`/dashboard/suppliers?highlight=${supplier.id}`)}>
                    <Truck className="mr-2 h-4 w-4" />
                    <span>{supplier.name}</span>
                </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  )
}
