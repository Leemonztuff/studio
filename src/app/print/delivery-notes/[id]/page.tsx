
"use client";

import { useEffect, useState, use } from "react";
import { DeliveryNote, useDeliveryNotes } from "@/hooks/use-delivery-notes";
import { Client, useClients } from "@/hooks/use-clients";
import { Company, useCompany } from "@/hooks/use-company";
import { DeliveryNoteTemplate } from "@/app/print/delivery-note-template";
import { AuthProvider } from "@/hooks/use-auth";
import { CompanyProvider as InnerCompanyProvider } from "@/hooks/use-company";


function DeliveryNotePrintPageContent({ params }: { params: { id: string } }) {
  const { getDeliveryNote } = useDeliveryNotes();
  const { getClient } = useClients();
  const { activeCompany } = useCompany();

  const [deliveryNote, setDeliveryNote] = useState<DeliveryNote | null>(null);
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
      const noteData = await getDeliveryNote(documentId);
      setDeliveryNote(noteData);
      
      if (noteData) {
        const clientData = await getClient(noteData.clientId);
        setClient(clientData);
      }
      setLoading(false);
    };

    fetchData();
  }, [documentId, getDeliveryNote, getClient, activeCompany]);

  if (loading) {
    return (
        <div className="p-10 text-center">
          <p>Cargando documento...</p>
        </div>
    );
  }
  
  if (!deliveryNote || !company) {
    return (
        <div className="p-10 text-center">
          <h1 className="text-xl font-bold text-destructive">Documento no encontrado</h1>
          <p>El remito que buscas no existe o no se pudo cargar.</p>
        </div>
    );
  }

  return (
      <DeliveryNoteTemplate deliveryNote={deliveryNote} client={client} company={company} />
  );
}

// This wrapper is needed to provide the Auth and Company context to the page
export default function DeliveryNotePrintPage({ params }: { params: { id: string } }) {
  return (
    <AuthProvider>
      <InnerCompanyProvider>
        <DeliveryNotePrintPageContent params={params} />
      </InnerCompanyProvider>
    </AuthProvider>
  )
}
