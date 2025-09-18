
import { Invoice } from '@/hooks/use-invoices';
import { Client } from '@/hooks/use-clients';
import { format } from 'date-fns';
import { Company } from '@/hooks/use-company';

interface InvoiceTemplateProps {
  invoice: Invoice;
  client: Client | null;
  company: Company;
}

export function InvoiceTemplate({ invoice, client, company }: InvoiceTemplateProps) {
  
  const docType = 'A'; // Assuming 'A' for now, can be dynamic later
  const docCode = '01'; // Code for Factura A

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
              <span className="text-5xl font-bold">{docType}</span>
              <div>
                  <p className='text-xs font-mono'>Cod. {docCode}</p>
                  <h2 className="text-xl font-bold">FACTURA</h2>
                  <p className="font-mono">Nro: {invoice.afipNumber || invoice.invoiceNumber}</p>
                  <p>Fecha: {format(invoice.date.toDate(), 'dd/MM/yyyy')}</p>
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
          <p><span className="font-bold">Razón Social:</span> {invoice.clientName}</p>
          <p><span className="font-bold">CUIT/DNI:</span> {client?.taxId || 'N/A'}</p>
        </div>
        <div>
          <p><span className="font-bold">Condición frente al IVA:</span> {client?.taxCondition || 'Consumidor Final'}</p>
          <p><span className="font-bold">Remito Nro:</span> {invoice.deliveryNoteId?.substring(0, 10) || '---'}</p>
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
            {invoice.items.map((item, index) => (
              <tr key={index} className="border-b border-gray-300">
                <td className="p-1">{item.productName}</td>
                <td className="p-1 text-right">{item.quantity.toFixed(2)}</td>
                <td className="p-1 text-right">${(item.unitPrice).toFixed(2)}</td>
                <td className="p-1 text-right">21.00%</td>
                <td className="p-1 text-right">${(item.quantity * item.unitPrice).toFixed(2)}</td>
              </tr>
            ))}
             {Array.from({ length: 15 - invoice.items.length }).map((_, i) => (
                <tr key={`empty-${i}`} className="border-b border-gray-300 h-6"><td colSpan={5}></td></tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="flex justify-end mb-4">
        <div className="w-1/3 text-xs">
          <div className="flex justify-between"><span>Subtotal:</span><span>${invoice.subtotal.toFixed(2)}</span></div>
          <div className="flex justify-between"><span>IVA 21%:</span><span>${invoice.taxAmount.toFixed(2)}</span></div>
          <div className="flex justify-between font-bold text-sm mt-1 border-t border-gray-800 pt-1"><span>Total:</span><span>${invoice.total.toFixed(2)}</span></div>
        </div>
      </div>

       {invoice.cae && (
        <div className="text-center text-[10px] mt-4 text-gray-500">
            <p>CAE: {invoice.cae} | Fecha Vto. CAE: {invoice.caeDueDate}</p>
        </div>
       )}
    </div>
  );
}
