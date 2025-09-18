
"use client";

import { MoreHorizontal, Pencil, Trash2, Receipt, AlertCircle, Printer, FileCheck } from "lucide-react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { useProformas, Proforma } from "@/hooks/use-proformas";
import { useReceipts } from "@/hooks/use-receipts";
import { useToast } from "@/hooks/use-toast";
import { DashboardPage } from "@/components/dashboard-page";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import { PrintActionButton } from "@/components/print-action-button";

export default function ProformasPage() {
  const { proformas, loading, error, deleteProforma, updateProformaStatus } = useProformas();
  const { createReceiptFromProforma } = useReceipts();
  const { toast } = useToast();

  const handleMarkAsPaid = async (proforma: Proforma) => {
    if (proforma.status === 'paid') return;
    await updateProformaStatus(proforma.id, 'paid');
    toast({
        title: "Proforma Pagada",
        description: "La factura proforma ha sido marcada como pagada.",
    });
  }
  
  const handleGenerateReceipt = async (proforma: Proforma) => {
      if (proforma.status !== 'paid') {
          toast({
              title: "Acción no permitida",
              description: "Solo puedes generar recibos de proformas pagadas.",
              variant: "destructive"
          });
          return;
      }
      // This function is now a placeholder as the logic was moved.
      // A proper implementation would open a dialog to select a treasury account.
      await createReceiptFromProforma(proforma);
  }

  const getStatusBadge = (status: Proforma['status']) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary">Pendiente</Badge>;
      case "paid":
        return <Badge>Pagada</Badge>;
      case "cancelled":
        return <Badge variant="destructive">Anulada</Badge>;
      default:
        return <Badge variant="outline">Desconocido</Badge>;
    }
  };

  const proformaColumns = [
    { header: "Número", accessor: (p: Proforma) => p.proformaNumber },
    { header: "Cliente", accessor: (p: Proforma) => p.clientName },
    { header: "Estado", accessor: (p: Proforma) => getStatusBadge(p.status) },
    { header: "Fecha", accessor: (p: Proforma) => format(p.date.toDate(), 'dd/MM/yyyy'), hiddenOnMobile: true },
    { header: "Total", accessor: (p: Proforma) => `$${p.total.toFixed(2)}`, isNumeric: true },
  ];

  // Placeholder form component as proformas are not created directly
  const DummyForm = () => <div>Este módulo no permite añadir o editar directamente. Las proformas se generan desde las notas de pedido.</div>;

  const renderActions = (proforma: Proforma) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button aria-haspopup="true" size="icon" variant="ghost">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Acciones</DropdownMenuLabel>
        <PrintActionButton documentType="proformas" documentId={proforma.id} />
        <DropdownMenuSeparator />
        {proforma.status === 'pending' && (
          <DropdownMenuItem onClick={() => handleMarkAsPaid(proforma)}>
            <FileCheck className="mr-2 h-4 w-4" />
            Marcar como Pagada
          </DropdownMenuItem>
        )}
        {proforma.status === 'paid' && !proforma.relatedReceiptId && (
          <DropdownMenuItem onClick={() => handleGenerateReceipt(proforma)}>
            <Receipt className="mr-2 h-4 w-4" />
            Generar Recibo
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => deleteProforma(proforma.id)} className="text-destructive">
          <Trash2 className="mr-2 h-4 w-4" />
          Anular
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <DashboardPage<Proforma>
      pageTitle="Facturas Proforma"
      data={proformas}
      columns={[
        ...proformaColumns,
        // The accessor here is a dummy, the renderActions will override it
        { header: "Acciones", accessor: (p: Proforma) => renderActions(p), isNumeric: true }
      ]}
      loading={loading}
      error={error}
      onAdd={() => toast({ title: "Acción no disponible", description: "Las proformas se generan desde las Notas de Pedido."})}
      onUpdate={() => { /* Proformas are not editable */ }}
      onDelete={(proforma) => deleteProforma(proforma.id)}
      FormComponent={DummyForm}
      formDialogProps={{
        title: { add: "", edit: "Acciones de Proforma" },
        description: { add: "", edit: "Gestiona el estado o imprime la proforma." }
      }}
      searchPlaceholder="Buscar por número o cliente..."
      searchKey="proformaNumber"
      emptyState={{
        Icon: Receipt,
        title: "No hay facturas proforma.",
        description: "Genera una proforma desde una nota de pedido para solicitar un pago."
      }}
    />
  );
}
