
"use client";

import { useEffect, useState, use } from "react";
import { Order, useOrders } from "@/hooks/use-orders";
import { Company, useCompany } from "@/hooks/use-company";
import { OrderTemplate } from "@/app/print/order-template";
import { AuthProvider } from "@/hooks/use-auth";
import { CompanyProvider as InnerCompanyProvider } from "@/hooks/use-company";

function OrderPrintPageContent({ params }: { params: { id: string } }) {
  const { getOrder } = useOrders();
  const { activeCompany } = useCompany();

  const [order, setOrder] = useState<Order | null>(null);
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
      const orderData = await getOrder(documentId);
      setOrder(orderData);
      setLoading(false);
    };

    fetchData();
  }, [documentId, getOrder, activeCompany]);

  if (loading) {
    return (
        <div className="p-10 text-center">
          <p>Cargando documento...</p>
        </div>
    );
  }

  if (!order || !company) {
    return (
        <div className="p-10 text-center">
          <h1 className="text-xl font-bold text-destructive">Documento no encontrado</h1>
          <p>La nota de pedido que buscas no existe o no se pudo cargar.</p>
        </div>
    );
  }

  return (
      <OrderTemplate order={order} company={company} />
  );
}


// This wrapper is needed to provide the Auth and Company context to the page
export default function OrderPrintPage({ params }: { params: { id: string } }) {
  return (
    <AuthProvider>
      <InnerCompanyProvider>
        <OrderPrintPageContent params={params} />
      </InnerCompanyProvider>
    </AuthProvider>
  )
}
