
import { DeliveryNote } from '@/hooks/use-delivery-notes';
import { Client } from '@/hooks/use-clients';
import { format } from 'date-fns';
import { Company } from '@/hooks/use-company';

interface DeliveryNoteTemplateProps {
  deliveryNote: DeliveryNote;
  client: Client | null;
  company: Company;
}

export function DeliveryNoteTemplate({ deliveryNote, client, company }: DeliveryNoteTemplateProps) {
  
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
              <span className="text-5xl font-bold">R</span>
              <div>
                  <h2 className="text-xl font-bold">REMITO</h2>
                  <p className="font-mono">Nro: {deliveryNote.deliveryNoteNumber}</p>
                  <p>Fecha: {deliveryNote.createdAt ? format(deliveryNote.createdAt.toDate(), 'dd/MM/yyyy') : ''}</p>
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

      {/* Client & Shipping Info */}
      <div className="grid grid-cols-2 gap-4 text-xs mb-4">
        <div>
          <p><span className="font-bold">Razón Social:</span> {deliveryNote.clientName}</p>
          <p><span className="font-bold">CUIT/DNI:</span> {client?.taxId || 'N/A'}</p>
          <p><span className="font-bold">Lugar de Entrega:</span> {deliveryNote.shippingAddress}</p>
          <p><span className="font-bold">Vendedor:</span> 1</p>
          <p><span className="font-bold">C. Reembolso:</span> -</p>
        </div>
        <div>
          <p><span className="font-bold">Cliente:</span> {deliveryNote.clientId.substring(0,10)}</p>
          <p><span className="font-bold">Teléfono:</span> {client?.phone || 'N/A'}</p>
          <p><span className="font-bold">Horario de Entrega:</span> L A V DE 12:00 A 18:00HS</p>
          <p><span className="font-bold">Cant. Bultos:</span> {deliveryNote.numberOfPackages || 1}</p>
          <p><span className="font-bold">Redespachado por:</span> -</p>
        </div>
      </div>
      <p className="text-xs"><span className="font-bold">Observaciones:</span> {deliveryNote.notes || 'Sin observaciones.'}</p>
      
      {/* Items Table */}
      <div className="my-4">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-gray-200 border-y border-gray-800">
              <th className="p-1 font-bold text-left">DESCRIPCIÓN</th>
              <th className="p-1 font-bold text-right w-24">CANTIDAD</th>
              <th className="p-1 font-bold text-right w-20">UNIDAD</th>
            </tr>
          </thead>
          <tbody>
            {deliveryNote.items.map((item, index) => (
              <tr key={index} className="border-b border-gray-300">
                <td className="p-1">{item.productName}</td>
                <td className="p-1 text-right">{item.quantity.toFixed(2)}</td>
                <td className="p-1 text-right">UN</td>
              </tr>
            ))}
            {/* Fill empty rows for consistent height */}
            {Array.from({ length: 15 - deliveryNote.items.length }).map((_, i) => (
                <tr key={`empty-${i}`} className="border-b border-gray-300 h-6"><td colSpan={3}></td></tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-8 items-end">
              <div className="space-y-2">
                 <div className="border-t border-gray-800 pt-1">Firma</div>
                 <div className="border-t border-gray-800 pt-1">Aclaración</div>
                 <div className="grid grid-cols-2 gap-4">
                    <div className="border-t border-gray-800 pt-1">DNI</div>
                    <div className="border-t border-gray-800 pt-1">Fecha</div>
                 </div>
              </div>
               <div>
                  <p className="font-bold">DATOS TRANSPORTISTA</p>
                  <p>Transporte: {deliveryNote.carrierName || 'N/A'}</p>
                  <p>CUIT: {deliveryNote.carrier?.taxId || 'N/A'}</p>
                  <p>Domicilio: {deliveryNote.carrier?.address || 'N/A'}</p>
                  <p>Teléfono: {deliveryNote.carrier?.phone || 'N/A'}</p>
              </div>
          </div>
          <div className="text-center pt-4">
              <p className="font-bold text-gray-500">Documento no válido como factura</p>
          </div>
      </div>
       <div className="text-center text-[10px] mt-4 text-gray-500">
            <p>CAI: 61240213387008 Fecha Vto.: 2028-08-12</p>
        </div>
    </div>
  );
}
