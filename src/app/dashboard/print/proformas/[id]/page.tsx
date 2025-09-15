
"use client";

import { useEffect, useState } from "react";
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
  const { id } = params;

  useEffect(() => {
    if (!activeCompany) return;

    setCompany(activeCompany);

    const fetchData = async () => {
      setLoading(true);
      const proformaData = await getProforma(id);
      setProforma(proformaData);

      if (proformaData) {
        const clientData = await getClient(proformaData.clientId);
        setClient(clientData);
      }
      setLoading(false);
    };

    fetchData();
  }, [id, getProforma, getClient, activeCompany]);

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
