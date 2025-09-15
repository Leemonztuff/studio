import PrintLayout from "../../print-layout";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Proforma } from "@/hooks/use-proformas";
import ProformaTemplate from "../../proforma-template";

async function getProformaData(companyId: string, proformaId: string): Promise<Proforma | null> {
  const proformaRef = doc(db, `companies/${companyId}/proforma_invoices`, proformaId);
  const proformaSnap = await getDoc(proformaRef);
  if (proformaSnap.exists()) {
    return { id: proformaSnap.id, ...proformaSnap.data() } as Proforma;
  }
  return null;
}

// This is a simplified way to get company info for printing.
// In a real app, this might come from a different source or be cached.
async function getCompanyInfo(companyId: string) {
    const companyInfoRef = doc(db, `companies/${companyId}/info`, 'data');
    const companyInfoSnap = await getDoc(companyInfoRef);
    return companyInfoSnap.data();
}

export default async function ProformaPrintPage({ params }: { params: { id: string } }) {
  // FIXME: This is hardcoded for now, but should be dynamic based on the user's active company.
  const companyId = 'sYWfktCqySGzr2BMRx0G';
  const proformaData = await getProformaData(companyId, params.id);
  const companyInfo = await getCompanyInfo(companyId);

  if (!proformaData || !companyInfo) {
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
      <ProformaTemplate proforma={proformaData} company={companyInfo} />
    </PrintLayout>
  );
}
