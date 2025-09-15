
import PrintLayout from "../../print-layout";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Order } from "@/hooks/use-orders";
import OrderTemplate from "../../order-template";

async function getOrderData(companyId: string, orderId: string): Promise<Order | null> {
  const orderRef = doc(db, `companies/${companyId}/orders`, orderId);
  const orderSnap = await getDoc(orderRef);
  if (orderSnap.exists()) {
    return { id: orderSnap.id, ...orderSnap.data() } as Order;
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

export default async function OrderPrintPage({ params }: { params: { id: string } }) {
  // FIXME: This is hardcoded for now, but should be dynamic based on the user's active company.
  const companyId = 'sYWfktCqySGzr2BMRx0G';
  const orderData = await getOrderData(companyId, params.id);
  const companyInfo = await getCompanyInfo(companyId);

  if (!orderData || !companyInfo) {
    return (
      <PrintLayout>
        <div className="p-10 text-center">
          <h1 className="text-xl font-bold text-destructive">Documento no encontrado</h1>
          <p>La nota de pedido que buscas no existe o no se pudo cargar.</p>
        </div>
      </PrintLayout>
    );
  }

  return (
    <PrintLayout>
      <OrderTemplate order={orderData} company={companyInfo} />
    </PrintLayout>
  );
}
