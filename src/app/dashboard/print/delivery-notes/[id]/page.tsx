
"use client";

import { useEffect, useState } from "react";
import PrintLayout from "../../print-layout";
import { DeliveryNote, useDeliveryNotes } from "@/hooks/use-delivery-notes";
import { Client, useClients } from "@/hooks/use-clients";
import { Company, useCompany } from "@/hooks/use-company";
import DeliveryNoteTemplate from "../../delivery-note-template";

export default function DeliveryNotePrintPage({ params }: { params: { id: string } }) {
  const { getDeliveryNote } = useDeliveryNotes();
  const { getClient } = useClients();
  const { activeCompany } = useCompany();

  const [deliveryNote, setDeliveryNote] = useState<DeliveryNote | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeCompany) return;
    
    setCompany(activeCompany);

    const fetchData = async () => {
      setLoading(true);
      const noteData = await getDeliveryNote(params.id);
      setDeliveryNote(noteData);
      
      if (noteData) {
        const clientData = await getClient(noteData.clientId);
        setClient(clientData);
      }
      setLoading(false);
    };

    fetchData();
  }, [params.id, getDeliveryNote, getClient, activeCompany]);

  if (loading) {
    return (
      <PrintLayout>
        <div className="p-10 text-center">
          <p>Cargando documento...</p>
        </div>
      </PrintLayout>
    );
  }
  
  if (!deliveryNote || !company) {
    return (
      <PrintLayout>
        <div className="p-10 text-center">
          <h1 className="text-xl font-bold text-destructive">Documento no encontrado</h1>
          <p>El remito que buscas no existe o no se pudo cargar.</p>
        </div>
      </PrintLayout>
    );
  }

  return (
    <PrintLayout>
      <DeliveryNoteTemplate deliveryNote={deliveryNote} client={client} company={company} />
    </PrintLayout>
  );
}

