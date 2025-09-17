
"use client";

import { Printer } from "lucide-react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

interface PrintActionButtonProps {
  documentType: 'proformas' | 'orders' | 'delivery-notes' | 'invoices' | 'receipts';
  documentId: string;
}

export function PrintActionButton({ documentType, documentId }: PrintActionButtonProps) {
  
  const handlePrint = () => {
    // Note: The documentType 'proformas' is kept for potential future use or legacy data,
    // but new proformas might be generated under a different model.
    const printUrl = `/print/${documentType}/${documentId}`;
    window.open(printUrl, '_blank');
  };

  return (
    <DropdownMenuItem onClick={handlePrint}>
      <Printer className="mr-2 h-4 w-4" />
      Imprimir
    </DropdownMenuItem>
  );
}
