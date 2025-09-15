
import { Invoice } from '@/hooks/use-invoices';
import { Client } from '@/hooks/use-clients';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';

interface InvoiceTemplateProps {
  invoice: Invoice;
  client: Client | null;
  company: any; 
}

export default function InvoiceTemplate({ invoice, client, company }: InvoiceTemplateProps) {

  const getStatusBadge = (status: Invoice['status']) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary" className="print:bg-yellow-200">Pendiente de Pago</Badge>;
      case "paid":
        return <Badge className="print:bg-green-200">Pagada</Badge>;
      case "cancelled":
        return <Badge variant="destructive" className="print:bg-red-200">Anulada</Badge>;
      default:
        return <Badge variant="outline">Desconocido</Badge>;
    }
  };

  return (
    <div className="p-8 font-sans">
      <header className="flex justify-between items-start mb-8 pb-4 border-b-2 border-gray-200">
        <div>
          <h1 className="text-3xl font-bold font-headline text-gray-800">{company.name}</h1>
          <p className="text-gray-600">{company.address}</p>
          <p className="text-gray-600">{company.phone}</p>
          <p className="text-gray-600">{company.email}</p>
        </div>
        <div className="text-right">
          <h2 className="text-2xl font-semibold text-gray-700">FACTURA</h2>
          <p className="text-gray-500 font-mono text-lg">{invoice.invoiceNumber}</p>
          <div className="mt-2">{getStatusBadge(invoice.status)}</div>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-8 mb-8">
        <div className="bg-gray-50 p-4 rounded-lg border">
          <h3 className="font-semibold text-gray-800 mb-2 border-b pb-1">Facturado a:</h3>
          <p className="font-bold text-lg">{invoice.clientName}</p>
          {client?.taxId && <p>CUIT: {client.taxId}</p>}
          {client?.address && <p>{client.address}</p>}
          {client?.email && <p>{client.email}</p>}
        </div>
        <div className="bg-gray-50 p-4 rounded-lg border text-right">
            <p><span className="font-semibold">Fecha de Factura:</span> {format(invoice.date.toDate(), 'dd/MM/yyyy')}</p>
            {invoice.paymentMethod && <p className="capitalize"><span className="font-semibold">Método de Pago:</span> {invoice.paymentMethod.replace('_', ' ')}</p>}
        </div>
      </section>

      <section className="mb-8">
        <table className="w-full">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-2 text-left font-semibold text-gray-700">Descripción</th>
              <th className="p-2 text-center font-semibold text-gray-700">Cantidad</th>
              <th className="p-2 text-right font-semibold text-gray-700">Precio Unit.</th>
              <th className="p-2 text-right font-semibold text-gray-700">Total</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item, index) => (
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
        <div className="w-full md:w-1/3">
           <div className="flex justify-between py-1 text-gray-700">
            <span className="font-semibold">Subtotal:</span>
            <span>${invoice.subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between py-1 text-gray-700">
            <span className="font-semibold">IVA (21%):</span>
            <span>${invoice.taxAmount.toFixed(2)}</span>
          </div>
          <div className="flex justify-between font-bold text-xl text-gray-800 border-t-2 pt-2 mt-2">
            <span>TOTAL:</span>
            <span>${invoice.total.toFixed(2)}</span>
          </div>
        </div>
      </section>

      <footer className="text-center text-gray-500 text-xs mt-12 pt-4 border-t">
        <p>¡Gracias por su compra!</p>
      </footer>
    </div>
  );
}
