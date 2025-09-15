
"use client";

import { useEffect, useState, use } from "react";
import { Proforma, useProformas } from "@/hooks/use-proformas";
import { Client, useClients } from "@/hooks/use-clients";
import { Company, useCompany } from "@/hooks/use-company";
import { ProformaTemplate } from "@/app/print/proforma-template";
import { AuthProvider } from "@/hooks/use-auth";
import { CompanyProvider as InnerCompanyProvider } from "@/hooks/use-company";


function ProformaPrintPageContent({ params }: { params: { id: string } }) {
  const { getProforma } = useProformas();
  const { getClient } = useClients();
  const { activeCompany } = useCompany();

  const [proforma, setProforma] = useState<Proforma | null>(null);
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
      const proformaData = await getProforma(documentId);
      setProforma(proformaData);

      if (proformaData) {
        const clientData = await getClient(proformaData.clientId);
        setClient(clientData);
      }
      setLoading(false);
    };

    fetchData();
  }, [documentId, getProforma, getClient, activeCompany]);

  if (loading) {
    return (
        <div className="p-10 text-center">
          <p>Cargando documento...</p>
        </div>
    );
  }

  if (!proforma || !company) {
    return (
        <div className="p-10 text-center">
          <h1 className="text-xl font-bold text-destructive">Documento no encontrado</h1>
          <p>La factura proforma que buscas no existe o no se pudo cargar.</p>
        </div>
    );
  }

  return (
      <ProformaTemplate proforma={proforma} client={client} company={company} />
  );
}

// This wrapper is needed to provide the Auth and Company context to the page
export default function ProformaPrintPage({ params }: { params: { id: string } }) {
  return (
    <AuthProvider>
      <InnerCompanyProvider>
        <ProformaPrintPageContent params={params} />
      </InnerCompanyProvider>
    </AuthProvider>
  )
}
