
"use client";

import { useState, useMemo, ReactNode } from "react";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";

interface DashboardPageProps<T> {
  pageTitle: string;
  data: T[];
  columns: {
    header: string;
    accessor: (item: T) => ReactNode;
    isNumeric?: boolean;
    hiddenOnMobile?: boolean;
  }[];
  loading: boolean;
  error?: Error | null;
  onAdd: () => void;
  onUpdate: (item: T) => void;
  onDelete: (item: T) => void;
  FormComponent: React.FC<{
    onSubmit: (values: any) => void;
    defaultValues: T | null;
    isSaving: boolean;
  }>;
  formDialogProps: {
    title: { add: string; edit: string };
    description: { add: string; edit: string };
    className?: string;
  };
  searchPlaceholder: string;
  emptyState: {
    Icon: React.ElementType;
    title: string;
    description: string;
  };
  searchKey?: keyof T;
}

export function DashboardPage<T extends { id: string; name?: string }>({
  pageTitle,
  data,
  columns,
  loading,
  error,
  onAdd,
  onUpdate,
  onDelete,
  FormComponent,
  formDialogProps,
  searchPlaceholder,
  emptyState,
  searchKey = "name",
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
      console.error(`Failed to submit ${pageTitle} form:`, error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredData = useMemo(() => {
    if (!searchTerm) return data;
    return data.filter((item) => {
      const value = item[searchKey as keyof T];
      return typeof value === 'string' && value.toLowerCase().includes(searchTerm.toLowerCase());
    });
  }, [data, searchTerm, searchKey]);

  const MobileCard = ({ item }: { item: T }) => (
    <Card>
      <CardContent className="p-4">
        <div className="flex justify-between items-start">
          <div className="font-semibold">{columns[0].accessor(item)}</div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" className="h-8 w-8">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleOpenDialog(item)}>
                <Pencil className="mr-2 h-4 w-4" /> Editar
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onDelete(item)} className="text-destructive">
                <Trash2 className="mr-2 h-4 w-4" /> Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="text-sm text-muted-foreground mt-2">
            {columns.slice(1).map((col, idx) => !col.hiddenOnMobile && (
                <div key={idx} className="flex justify-between">
                    <span>{col.header}:</span>
                    <span className={col.isNumeric ? 'text-right' : ''}>{col.accessor(item)}</span>
                </div>
            ))}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">{pageTitle}</h1>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant="outline" className="h-8 gap-1">
            <File className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">Exportar</span>
          </Button>
          <Button size="sm" className="h-8 gap-1" onClick={() => handleOpenDialog()}>
            <PlusCircle className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">Añadir</span>
          </Button>
        </div>
      </div>
      
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
            <div className="flex-1">
              <CardTitle className="font-headline">Lista de {pageTitle.toLowerCase()}</CardTitle>
              <CardDescription>Gestiona, busca y visualiza los {pageTitle.toLowerCase()} de tu empresa.</CardDescription>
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
          {/* Desktop Table */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((col, idx) => (
                    <TableHead key={idx} className={col.hiddenOnMobile ? "hidden md:table-cell" : ""}>
                      {col.header}
                    </TableHead>
                  ))}
                  <TableHead><span className="sr-only">Acciones</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}>
                      {columns.map((_, j) => <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>)}
                      <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                    </TableRow>
                  ))
                ) : filteredData.length > 0 ? (
                  filteredData.map((item) => (
                    <TableRow key={item.id}>
                      {columns.map((col, idx) => (
                        <TableCell key={idx} className={`${col.hiddenOnMobile ? "hidden md:table-cell" : ""} ${col.isNumeric ? 'text-right' : 'text-left'}`}>
                          {col.accessor(item)}
                        </TableCell>
                      ))}
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button aria-haspopup="true" size="icon" variant="ghost"><MoreHorizontal className="h-4 w-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => handleOpenDialog(item)}><Pencil className="mr-2 h-4 w-4" />Editar</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onDelete(item)} className="text-destructive"><Trash2 className="mr-2 h-4 w-4" />Eliminar</DropdownMenuItem>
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
          </div>
          {/* Mobile Cards */}
          <div className="grid gap-4 md:hidden">
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)
            ) : filteredData.length > 0 ? (
              filteredData.map((item) => <MobileCard key={item.id} item={item} />)
            ) : (
              <Alert>
                <emptyState.Icon className="h-4 w-4" />
                <AlertTitle>{emptyState.title}</AlertTitle>
                <AlertDescription>{emptyState.description}</AlertDescription>
              </Alert>
            )}
          </div>
        </CardContent>
        <CardFooter>
          <div className="text-xs text-muted-foreground">
            Mostrando <strong>{filteredData.length}</strong> de <strong>{data.length}</strong> {pageTitle.toLowerCase()}
          </div>
        </CardFooter>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className={formDialogProps.className || "sm:max-w-xl"}>
          <DialogHeader>
            <DialogTitle className="font-headline">{editingItem ? formDialogProps.title.edit : formDialogProps.title.add}</DialogTitle>
            <DialogDescription>{editingItem ? formDialogProps.description.edit : formDialogProps.description.add}</DialogDescription>
          </DialogHeader>
          <div className="overflow-y-auto max-h-[80vh] pr-2">
            <FormComponent
                onSubmit={handleFormSubmit}
                defaultValues={editingItem}
                isSaving={isSubmitting}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
