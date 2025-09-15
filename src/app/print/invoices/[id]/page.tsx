
"use client";

import { useEffect, useState, use } from "react";
import { Invoice, useInvoices } from "@/hooks/use-invoices";
import { Client, useClients } from "@/hooks/use-clients";
import { Company, useCompany } from "@/hooks/use-company";
import { InvoiceTemplate } from "@/app/print/invoice-template";
import { AuthProvider } from "@/hooks/use-auth";
import { CompanyProvider as InnerCompanyProvider } from "@/hooks/use-company";


function InvoicePrintPageContent({ params }: { params: { id: string } }) {
  const { getInvoice } = useInvoices();
  const { getClient } = useClients();
  const { activeCompany } = useCompany();

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);

  const [documentId, setDocumentId] = useState<string>('');

  try {
    const resolvedParams = use(Promise.resolve(params));
    if (documentId !== resolvedParams.id) {
      setDocumentId(resolvedParams.id);
    }
  } catch (error) {
     console.error("Error resolving params:", error);
  }

  useEffect(() => {
    if (!activeCompany || !documentId) return;
    
    setCompany(activeCompany);

    const fetchData = async () => {
      setLoading(true);
      const invoiceData = await getInvoice(documentId);
      setInvoice(invoiceData);
      
      if (invoiceData) {
        const clientData = await getClient(invoiceData.clientId);
        setClient(clientData);
      }
      setLoading(false);
    };

    fetchData();
  }, [documentId, getInvoice, getClient, activeCompany]);
  
  if (loading) {
    return (
        <div className="p-10 text-center">
          <p>Cargando documento...</p>
        </div>
    );
  }

  if (!invoice || !company) {
    return (
        <div className="p-10 text-center">
          <h1 className="text-xl font-bold text-destructive">Documento no encontrado</h1>
          <p>La factura que buscas no existe o no se pudo cargar.</p>
        </div>
    );
  }

  return (
      <InvoiceTemplate invoice={invoice} client={client} company={company} />
  );
}

// This wrapper is needed to provide the Auth and Company context to the page
export default function InvoicePrintPage({ params }: { params: { id: string } }) {
  return (
    <AuthProvider>
      <InnerCompanyProvider>
        <InvoicePrintPageContent params={params} />
      </InnerCompanyProvider>
    </AuthProvider>
  )
}
