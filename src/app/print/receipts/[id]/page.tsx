
"use client";

import { useEffect, useState, use } from "react";
import { Receipt, useReceipts } from "@/hooks/use-receipts";
import { Client, useClients } from "@/hooks/use-clients";
import { Company, useCompany } from "@/hooks/use-company";
import { ReceiptTemplate } from "@/app/print/receipt-template";
import { AuthProvider } from "@/hooks/use-auth";
import { CompanyProvider as InnerCompanyProvider } from "@/hooks/use-company";


function ReceiptPrintPageContent({ params }: { params: { id: string } }) {
  const { receipts, loading: loadingReceipts } = useReceipts();
  const { getClient } = useClients();
  const { activeCompany } = useCompany();

  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  
  const resolvedParams = use(params);
  const documentId = resolvedParams.id;

  useEffect(() => {
    if (!activeCompany || !documentId || loadingReceipts) return;
    
    setCompany(activeCompany);

    const fetchData = async () => {
      setLoading(true);
      const receiptData = receipts.find(r => r.id === documentId);
      setReceipt(receiptData || null);
      
      if (receiptData) {
        const clientData = await getClient(receiptData.clientId);
        setClient(clientData);
      }
      setLoading(false);
    };

    fetchData();
  }, [documentId, getClient, activeCompany, receipts, loadingReceipts]);

  useEffect(() => {
    if(!loading && receipt) {
      setTimeout(() => window.print(), 500);
    }
  }, [loading, receipt]);

  if (loading) {
    return (
        <div className="p-10 text-center">
          <p>Cargando documento...</p>
        </div>
    );
  }
  
  if (!receipt || !company) {
    return (
        <div className="p-10 text-center">
          <h1 className="text-xl font-bold text-destructive">Documento no encontrado</h1>
          <p>El recibo que buscas no existe o no se pudo cargar.</p>
        </div>
    );
  }

  return (
      <ReceiptTemplate receipt={receipt} client={client} company={company} />
  );
}

// This wrapper is needed to provide the Auth and Company context to the page
export default function ReceiptPrintPage({ params }: { params: { id: string } }) {
  return (
    <AuthProvider>
      <InnerCompanyProvider>
        <ReceiptPrintPageContent params={params} />
      </InnerCompanyProvider>
    </AuthProvider>
  )
}
