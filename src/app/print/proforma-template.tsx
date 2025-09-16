
import { Proforma } from '@/hooks/use-proformas';
import { Client } from '@/hooks/use-clients';
import { format } from 'date-fns';
import { Company } from '@/hooks/use-company';

interface ProformaTemplateProps {
  proforma: Proforma;
  client: Client | null;
  company: Company;
}

export function ProformaTemplate({ proforma, client, company }: ProformaTemplateProps) {
  
  return (
    <div className="bg-white p-8 font-sans text-sm text-gray-800">
      <div className="grid grid-cols-2 gap-4 mb-4">
        {/* Company Info */}
        <div>
          <h1 className="text-2xl font-bold font-headline uppercase">{company.name}</h1>
          <p>{company.address}</p>
          <p>Tel: {company.phone}</p>
          <p>IVA RESPONSABLE INSCRIPTO</p>
        </div>

        {/* Document Info */}
        <div className="border border-gray-800 p-2 text-center">
          <div className="flex justify-center items-center gap-4">
              <span className="text-5xl font-bold">X</span>
              <div>
                  <h2 className="text-xl font-bold">PROFORMA</h2>
                  <p className="font-mono">Nro: {proforma.proformaNumber}</p>
                  <p>Fecha: {format(proforma.date.toDate(), 'dd/MM/yyyy')}</p>
              </div>
          </div>
          <div className="text-xs mt-2">
            <p>C.U.I.T.: {company.taxId}</p>
            <p>Ing. Brutos: {company.iibb || company.taxId}</p>
            <p>Inicio de Activ.: {company.activityStartDate || 'N/A'}</p>
          </div>
        </div>
      </div>
      
      <hr className="border-t-2 border-gray-800 mb-4" />

      {/* Client Info */}
      <div className="grid grid-cols-2 gap-4 text-xs mb-4">
        <div>
          <p><span className="font-bold">Razón Social:</span> {proforma.clientName}</p>
          <p><span className="font-bold">CUIT/DNI:</span> {client?.taxId || 'N/A'}</p>
        </div>
        <div>
          <p><span className="font-bold">Condición frente al IVA:</span> {client?.taxCondition || 'Consumidor Final'}</p>
        </div>
      </div>
      
      {/* Items Table */}
      <div className="my-4">
        <table className="w-full text-xs">
          <thead className="bg-gray-200 border-y border-gray-800">
            <tr>
              <th className="p-1 font-bold text-left">DESCRIPCIÓN</th>
              <th className="p-1 font-bold text-right w-20">CANTIDAD</th>
              <th className="p-1 font-bold text-right w-24">PRECIO UNIT.</th>
              <th className="p-1 font-bold text-right w-24">% IVA</th>
              <th className="p-1 font-bold text-right w-24">SUBTOTAL</th>
            </tr>
          </thead>
          <tbody>
            {proforma.items.map((item, index) => (
              <tr key={index} className="border-b border-gray-300">
                <td className="p-1">{item.productName}</td>
                <td className="p-1 text-right">{item.quantity.toFixed(2)}</td>
                <td className="p-1 text-right">${(item.unitPrice).toFixed(2)}</td>
                <td className="p-1 text-right">21.00%</td>
                <td className="p-1 text-right">${(item.quantity * item.unitPrice).toFixed(2)}</td>
              </tr>
            ))}
             {Array.from({ length: 15 - proforma.items.length }).map((_, i) => (
                <tr key={`empty-${i}`} className="border-b border-gray-300 h-6"><td colSpan={5}></td></tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="flex justify-between items-end mb-4">
        {/* Payment Terms */}
        <div className="w-2/3 text-xs">
          {proforma.paymentTerms && (
            <div className="border border-gray-400 rounded p-2 bg-gray-50">
              <p className="font-bold underline">Condiciones de Pago:</p>
              <p>{proforma.paymentTerms}</p>
              {proforma.dueDate && (
                <p className="mt-1"><span className="font-bold">Fecha de Vencimiento:</span> {format(proforma.dueDate.toDate(), 'dd/MM/yyyy')}</p>
              )}
            </div>
          )}
        </div>
        {/* Totals */}
        <div className="w-1/3 text-xs">
          <div className="flex justify-between"><span>Subtotal:</span><span>${proforma.subtotal.toFixed(2)}</span></div>
          <div className="flex justify-between"><span>IVA 21%:</span><span>${proforma.taxAmount.toFixed(2)}</span></div>
          <div className="flex justify-between font-bold text-sm mt-1 border-t border-gray-800 pt-1"><span>Total:</span><span>${proforma.total.toFixed(2)}</span></div>
        </div>
      </div>
      
      <div className="text-center pt-4">
          <p className="font-bold text-gray-500">Documento no válido como factura</p>
      </div>

    </div>
  );
}
