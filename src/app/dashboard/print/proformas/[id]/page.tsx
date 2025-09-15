
"use client";

import { useEffect, useState } from "react";
import PrintLayout from "../../print-layout";
import { Proforma, useProformas } from "@/hooks/use-proformas";
import { Client, useClients } from "@/hooks/use-clients";
import { Company, useCompany } from "@/hooks/use-company";
import ProformaTemplate from "../../proforma-template";

export default function ProformaPrintPage({ params }: { params: { id: string } }) {
  const { getProforma } = useProformas();
  const { getClient } = useClients();
  const { activeCompany } = useCompany();

  const [proforma, setProforma] = useState<Proforma | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeCompany) return;

    setCompany(activeCompany);

    const fetchData = async () => {
      setLoading(true);
      const proformaData = await getProforma(params.id);
      setProforma(proformaData);

      if (proformaData) {
        const clientData = await getClient(proformaData.clientId);
        setClient(clientData);
      }
      setLoading(false);
    };

    fetchData();
  }, [params.id, getProforma, getClient, activeCompany]);

  if (loading) {
    return (
      <PrintLayout>
        <div className="p-10 text-center">
          <p>Cargando documento...</p>
        </div>
      </PrintLayout>
    );
  }

  if (!proforma || !company) {
    return (
      <PrintLayout>
        <div className="p-10 text-center">
          <h1 className="text-xl font-bold text-destructive">Documento no encontrado</h1>
          <p>La factura proforma que buscas no existe o no se pudo cargar.</p>
        </div>
      </PrintLayout>
    );
  }

  return (
    <PrintLayout>
      <ProformaTemplate proforma={proforma} client={client} company={company} />
    </PrintLayout>
  );
}
