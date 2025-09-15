
import { Proforma } from '@/hooks/use-proformas';
import { format } from 'date-fns';

interface ProformaTemplateProps {
  proforma: Proforma;
  company: any; // Simplified company info
}

export default function ProformaTemplate({ proforma, company }: ProformaTemplateProps) {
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
          <h2 className="text-2xl font-semibold text-gray-700">FACTURA PROFORMA</h2>
          <p className="text-gray-500 font-mono">Ref: {proforma.id.substring(0, 7).toUpperCase()}</p>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-4 mb-8">
        <div className="bg-gray-50 p-4 rounded-lg">
          <h3 className="font-semibold text-gray-800 mb-2 border-b pb-1">Cliente</h3>
          <p className="font-bold">{proforma.clientName}</p>
          {/* Add more client details if available */}
        </div>
        <div className="bg-gray-50 p-4 rounded-lg text-right">
            <p><span className="font-semibold">Fecha de Emisión:</span> {format(proforma.date.toDate(), 'dd/MM/yyyy')}</p>
            {proforma.validUntil && <p><span className="font-semibold">Válido Hasta:</span> {format(proforma.validUntil.toDate(), 'dd/MM/yyyy')}</p>}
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
            {proforma.items.map((item, index) => (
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
            <span>${proforma.subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="font-semibold text-gray-600">IVA (21%):</span>
            <span>${proforma.taxAmount.toFixed(2)}</span>
          </div>
          <div className="flex justify-between font-bold text-lg text-gray-800 border-t-2 pt-2 mt-2">
            <span>Total:</span>
            <span>${proforma.total.toFixed(2)}</span>
          </div>
        </div>
      </section>

      {proforma.notes && (
        <section className="bg-gray-50 p-4 rounded-lg border">
          <h4 className="font-semibold text-gray-800 mb-1">Notas Adicionales:</h4>
          <p className="text-gray-600 text-sm">{proforma.notes}</p>
        </section>
      )}

      <footer className="text-center text-gray-400 text-xs mt-12">
        <p>Gracias por su interés.</p>
        <p>{company.name} - Documento no válido como factura.</p>
      </footer>
    </div>
  );
}
