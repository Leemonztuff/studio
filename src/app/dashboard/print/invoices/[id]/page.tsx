
"use client";

import { useEffect, useState } from "react";
import PrintLayout from "../../print-layout";
import { Invoice, useInvoices } from "@/hooks/use-invoices";
import { Client, useClients } from "@/hooks/use-clients";
import { Company, useCompany } from "@/hooks/use-company";
import InvoiceTemplate from "../../invoice-template";

export default function InvoicePrintPage({ params }: { params: { id: string } }) {
  const { getInvoice } = useInvoices();
  const { getClient } = useClients();
  const { activeCompany } = useCompany();

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeCompany) return;
    
    setCompany(activeCompany);

    const fetchData = async () => {
      setLoading(true);
      const invoiceData = await getInvoice(params.id);
      setInvoice(invoiceData);
      
      if (invoiceData) {
        const clientData = await getClient(invoiceData.clientId);
        setClient(clientData);
      }
      setLoading(false);
    };

    fetchData();
  }, [params.id, getInvoice, getClient, activeCompany]);
  
  if (loading) {
    return (
      <PrintLayout>
        <div className="p-10 text-center">
          <p>Cargando documento...</p>
        </div>
      </PrintLayout>
    );
  }

  if (!invoice || !company) {
    return (
      <PrintLayout>
        <div className="p-10 text-center">
          <h1 className="text-xl font-bold text-destructive">Documento no encontrado</h1>
          <p>La factura que buscas no existe o no se pudo cargar.</p>
        </div>
      </PrintLayout>
    );
  }

  return (
    <PrintLayout>
      <InvoiceTemplate invoice={invoice} client={client} company={company} />
    </PrintLayout>
  );
}
