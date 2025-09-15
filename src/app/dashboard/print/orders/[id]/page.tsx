
"use client";

import { useEffect, useState } from "react";
import PrintLayout from "../../print-layout";
import { Order, useOrders } from "@/hooks/use-orders";
import { Company, useCompany } from "@/hooks/use-company";
import OrderTemplate from "../../order-template";

export default async function OrderPrintPage({ params }: { params: { id: string } }) {
  const { getOrder } = useOrders();
  const { activeCompany } = useCompany();

  const [order, setOrder] = useState<Order | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    if (!activeCompany) return;

    setCompany(activeCompany);

    const fetchData = async () => {
      setLoading(true);
      const orderData = await getOrder(params.id);
      setOrder(orderData);
      setLoading(false);
    };

    fetchData();
  }, [params.id, getOrder, activeCompany]);

  if (loading) {
    return (
      <PrintLayout>
        <div className="p-10 text-center">
          <p>Cargando documento...</p>
        </div>
      </PrintLayout>
    );
  }

  if (!order || !company) {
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
      <OrderTemplate order={order} company={company} />
    </PrintLayout>
  );
}

