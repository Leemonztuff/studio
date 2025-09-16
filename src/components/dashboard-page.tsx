
"use client";

import { useState, useMemo } from "react";
import { PlusCircle, File, MoreHorizontal, Pencil, Trash2, Search } from "lucide-react";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";

interface DashboardPageProps<T> {
  title: string;
  data: T[];
  columns: {
    header: string;
    accessor: keyof T;
    hiddenOnMobile?: boolean;
  }[];
  loading: boolean;
  onAdd: () => void;
  onUpdate: (item: T) => void;
  onDelete: (itemId: string) => void;
  FormComponent: React.FC<{
    onSubmit: (values: any) => void;
    defaultValues: T | null;
    isSaving: boolean;
  }>;
  formDialogTitle: {
    add: string;
    edit: string;
  };
  searchPlaceholder: string;
  emptyState: {
    title: string;
    description: string;
    Icon: React.ElementType;
  };
}

export function DashboardPage<T extends { id: string; name: string }>({
  title,
  data,
  columns,
  loading,
  onAdd,
  onUpdate,
  onDelete,
  FormComponent,
  formDialogTitle,
  searchPlaceholder,
  emptyState,
}: DashboardPageProps<T>) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingItem, setEditingItem] = useState<T | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const handleOpenDialog = (item?: T) => {
    setEditingItem(item || null);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setEditingItem(null);
    setIsDialogOpen(false);
  };

  const handleFormSubmit = async (values: any) => {
    setIsSubmitting(true);
    try {
      if (editingItem) {
        await onUpdate({ ...editingItem, ...values });
      } else {
        await onAdd(values);
      }
      handleCloseDialog();
    } catch (error) {
      console.error("Failed to submit form:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredData = useMemo(() => {
    if (!searchTerm) return data;
    return data.filter((item) =>
      item.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [data, searchTerm]);

  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">{title}</h1>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant="outline" className="h-8 gap-1">
            <File className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
              Exportar
            </span>
          </Button>
          <Button size="sm" className="h-8 gap-1" onClick={() => handleOpenDialog()}>
            <PlusCircle className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
              Añadir {title}
            </span>
          </Button>
        </div>
      </div>
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
            <div>
              <CardTitle className="font-headline">Lista de {title}</CardTitle>
              <CardDescription>
                Gestiona los {title.toLowerCase()} de tu empresa.
              </CardDescription>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder={searchPlaceholder}
                className="w-full md:w-[300px] pl-8"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((col) => (
                  <TableHead key={String(col.accessor)} className={col.hiddenOnMobile ? "hidden md:table-cell" : ""}>
                    {col.header}
                  </TableHead>
                ))}
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    {columns.map((col) => (
                      <TableCell key={String(col.accessor)} className={col.hiddenOnMobile ? "hidden md:table-cell" : ""}>
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                    ))}
                    <TableCell>
                      <Skeleton className="h-5 w-8" />
                    </TableCell>
                  </TableRow>
                ))
              ) : filteredData.length > 0 ? (
                filteredData.map((item) => (
                  <TableRow key={item.id}>
                    {columns.map((col) => (
                      <TableCell key={String(col.accessor)} className={col.hiddenOnMobile ? "hidden md:table-cell" : ""}>
                        {String(item[col.accessor] ?? '-')}
                      </TableCell>
                    ))}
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
                          <DropdownMenuItem onClick={() => handleOpenDialog(item)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive" onClick={() => onDelete(item.id)}>
                            <Trash2 className="mr-2 h-4 w-4" />
                            Eliminar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length + 1} className="h-24 text-center">
                    <Alert className="max-w-md mx-auto">
                      <emptyState.Icon className="h-4 w-4" />
                      <AlertTitle>{emptyState.title}</AlertTitle>
                      <AlertDescription>{emptyState.description}</AlertDescription>
                    </Alert>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
        <CardFooter>
          <div className="text-xs text-muted-foreground">
            Mostrando <strong>{filteredData.length}</strong> de <strong>{data.length}</strong> {title.toLowerCase()}
          </div>
        </CardFooter>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-headline">
              {editingItem ? formDialogTitle.edit : formDialogTitle.add}
            </DialogTitle>
          </DialogHeader>
          <FormComponent
            onSubmit={handleFormSubmit}
            defaultValues={editingItem}
            isSaving={isSubmitting}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
