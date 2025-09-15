
import PrintLayout from "../../print-layout";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Invoice } from "@/hooks/use-invoices";
import { Client } from "@/hooks/use-clients";
import InvoiceTemplate from "../../invoice-template";

async function getData(companyId: string, invoiceId: string) {
  const invoiceRef = doc(db, `companies/${companyId}/invoices`, invoiceId);
  const invoiceSnap = await getDoc(invoiceRef);
  
  if (!invoiceSnap.exists()) return { invoice: null, client: null, company: null };

  const invoice = { id: invoiceSnap.id, ...invoiceSnap.data() } as Invoice;

  const clientRef = doc(db, `companies/${companyId}/clients`, invoice.clientId);
  const clientSnap = await getDoc(clientRef);
  const client = clientSnap.exists() ? { id: clientSnap.id, ...clientSnap.data() } as Client : null;

  const companyInfoRef = doc(db, `companies/${companyId}/info`, 'data');
  const companyInfoSnap = await getDoc(companyInfoRef);
  const company = companyInfoSnap.data();

  return { invoice, client, company };
}

export default async function InvoicePrintPage({ params }: { params: { id: string } }) {
  // FIXME: This is hardcoded for now, but should be dynamic based on the user's active company.
  const companyId = 'sYWfktCqySGzr2BMRx0G';
  const { invoice, client, company } = await getData(companyId, params.id);
  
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
