
import { Order } from '@/hooks/use-orders';
import { format } from 'date-fns';
import { Company } from '@/hooks/use-company';

interface OrderTemplateProps {
  order: Order;
  company: Company;
}

export function OrderTemplate({ order, company }: OrderTemplateProps) {
  return (
    <div className="p-8 font-sans">
      <header className="flex justify-between items-start mb-8">
        <div>
          <h1 className="text-3xl font-bold font-headline text-gray-800">{company.name}</h1>
          <p className="text-gray-600">{company.address}</p>
          <p className="text-gray-600">{company.phone}</p>
          <p className="text-gray-600">{company.email}</p>
        </div>
        <div className="text-right">
          <h2 className="text-2xl font-semibold text-gray-700">Nota de Pedido</h2>
          <p className="text-gray-500 font-mono">{order.orderNumber}</p>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-4 mb-8">
        <div className="bg-gray-50 p-4 rounded-lg">
          <h3 className="font-semibold text-gray-800 mb-2 border-b pb-1">Cliente</h3>
          <p className="font-bold">{order.clientName}</p>
          {/* Add more client details if available */}
        </div>
        <div className="bg-gray-50 p-4 rounded-lg text-right">
            <p><span className="font-semibold">Fecha del Pedido:</span> {format(order.date.toDate(), 'dd/MM/yyyy')}</p>
            {order.validUntil && <p><span className="font-semibold">Válido Hasta:</span> {format(order.validUntil.toDate(), 'dd/MM/yyyy')}</p>}
        </div>
      </section>

      <section className="mb-8">
        <table className="w-full">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-2 text-left font-semibold text-gray-700">Ítem</th>
              <th className="p-2 text-center font-semibold text-gray-700">Cantidad</th>
              <th className="p-2 text-right font-semibold text-gray-700">Precio Unitario</th>
              <th className="p-2 text-right font-semibold text-gray-700">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item, index) => (
              <tr key={index} className="border-b">
                <td className="p-2">{item.productName}</td>
                <td className="p-2 text-center">{item.quantity}</td>
                <td className="p-2 text-right">${item.unitPrice.toFixed(2)}</td>
                <td className="p-2 text-right">${(item.quantity * item.unitPrice).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      
      <section className="flex justify-end mb-8">
        <div className="w-1/3">
           <div className="flex justify-between py-1">
            <span className="font-semibold text-gray-600">Subtotal:</span>
            <span>${order.subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="font-semibold text-gray-600">IVA (21%):</span>
            <span>${order.taxAmount.toFixed(2)}</span>
          </div>
          <div className="flex justify-between font-bold text-lg text-gray-800 border-t-2 pt-2 mt-2">
            <span>Total:</span>
            <span>${order.total.toFixed(2)}</span>
          </div>
        </div>
      </section>

      {order.notes && (
        <section className="bg-gray-50 p-4 rounded-lg border">
          <h4 className="font-semibold text-gray-800 mb-1">Notas Adicionales:</h4>
          <p className="text-gray-600 text-sm">{order.notes}</p>
        </section>
      )}

      <footer className="text-center text-gray-400 text-xs mt-12">
        <p>Gracias por su pedido.</p>
        <p>{company.name} - Documento no válido como factura.</p>
      </footer>
    </div>
  );
}
