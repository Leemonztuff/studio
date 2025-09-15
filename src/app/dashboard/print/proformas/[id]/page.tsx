
import PrintLayout from "../../print-layout";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Proforma } from "@/hooks/use-proformas";
import ProformaTemplate from "../../proforma-template";
import { Client } from "@/hooks/use-clients";

async function getData(companyId: string, proformaId: string) {
  const proformaRef = doc(db, `companies/${companyId}/proforma_invoices`, proformaId);
  const proformaSnap = await getDoc(proformaRef);
  if (!proformaSnap.exists()) {
    return { proforma: null, client: null, company: null };
  }

  const proforma = { id: proformaSnap.id, ...proformaSnap.data() } as Proforma;

  const clientRef = doc(db, `companies/${companyId}/clients`, proforma.clientId);
  const clientSnap = await getDoc(clientRef);
  const client = clientSnap.exists() ? { id: clientSnap.id, ...clientSnap.data() } as Client : null;

  const companyInfoRef = doc(db, `companies/${companyId}/info`, 'data');
  const companyInfoSnap = await getDoc(companyInfoRef);
  const company = companyInfoSnap.data();

  return { proforma, client, company };
}


export default async function ProformaPrintPage({ params }: { params: { id: string } }) {
  // FIXME: This is hardcoded for now, but should be dynamic based on the user's active company.
  const companyId = 'sYWfktCqySGzr2BMRx0G';
  const { proforma, client, company } = await getData(companyId, params.id);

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
