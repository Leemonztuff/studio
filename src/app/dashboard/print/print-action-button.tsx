
"use client";

import { Printer } from "lucide-react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

interface PrintActionButtonProps {
  documentType: 'proformas' | 'delivery-notes' | 'invoices';
  documentId: string;
}

export function PrintActionButton({ documentType, documentId }: PrintActionButtonProps) {
  
  const handlePrint = () => {
    const printUrl = `/dashboard/print/${documentType}/${documentId}`;
    window.open(printUrl, '_blank');
  };

  return (
    <DropdownMenuItem onClick={handlePrint}>
      <Printer className="mr-2 h-4 w-4" />
      Imprimir
    </DropdownMenuItem>
  );
}
