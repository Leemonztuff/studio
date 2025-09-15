
import PrintLayout from "../../print-layout";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { DeliveryNote } from "@/hooks/use-delivery-notes";
import { Client } from "@/hooks/use-clients";
import DeliveryNoteTemplate from "../../delivery-note-template";

async function getData(companyId: string, deliveryNoteId: string) {
  const deliveryNoteRef = doc(db, `companies/${companyId}/delivery_notes`, deliveryNoteId);
  const deliveryNoteSnap = await getDoc(deliveryNoteRef);
  
  if (!deliveryNoteSnap.exists()) return { deliveryNote: null, client: null, company: null };

  const deliveryNote = { id: deliveryNoteSnap.id, ...deliveryNoteSnap.data() } as DeliveryNote;

  const clientRef = doc(db, `companies/${companyId}/clients`, deliveryNote.clientId);
  const clientSnap = await getDoc(clientRef);
  const client = clientSnap.exists() ? { id: clientSnap.id, ...clientSnap.data() } as Client : null;

  const companyInfoRef = doc(db, `companies/${companyId}/info`, 'data');
  const companyInfoSnap = await getDoc(companyInfoRef);
  const company = companyInfoSnap.data();

  return { deliveryNote, client, company };
}

export default async function DeliveryNotePrintPage({ params }: { params: { id: string } }) {
  // FIXME: This is hardcoded for now, but should be dynamic based on the user's active company.
  const companyId = 'sYWfktCqySGzr2BMRx0G';
  const { deliveryNote, client, company } = await getData(companyId, params.id);
  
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
