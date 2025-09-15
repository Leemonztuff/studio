
import { DeliveryNote } from '@/hooks/use-delivery-notes';
import { Client } from '@/hooks/use-clients';
import { format } from 'date-fns';

interface DeliveryNoteTemplateProps {
  deliveryNote: DeliveryNote;
  client: Client | null;
  company: any; 
}

export default function DeliveryNoteTemplate({ deliveryNote, client, company }: DeliveryNoteTemplateProps) {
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
          <h2 className="text-2xl font-semibold text-gray-700">REMITO</h2>
          <p className="text-gray-500 font-mono text-lg">{deliveryNote.deliveryNoteNumber}</p>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-8 mb-8">
        <div className="bg-gray-50 p-4 rounded-lg border">
          <h3 className="font-semibold text-gray-800 mb-2 border-b pb-1">Datos del Cliente</h3>
          <p className="font-bold text-lg">{deliveryNote.clientName}</p>
          <p>{client?.taxId && `CUIT: ${client.taxId}`}</p>
          <p>{client?.address}</p>
          <p>{client?.email}</p>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg border text-right">
            <p><span className="font-semibold">Fecha de Emisión:</span> {format(deliveryNote.createdAt.toDate(), 'dd/MM/yyyy')}</p>
            {deliveryNote.dispatchDate && <p><span className="font-semibold">Fecha de Despacho:</span> {format(deliveryNote.dispatchDate.toDate(), 'dd/MM/yyyy')}</p>}
            <p className="mt-2"><span className="font-semibold">Proforma Ref:</span> {deliveryNote.proformaId.substring(0,7).toUpperCase()}</p>
        </div>
      </section>

      <section className="mb-8">
         <h3 className="font-semibold text-lg text-gray-800 mb-2">Detalles del Envío</h3>
        <div className="border rounded-lg p-4 grid grid-cols-2 gap-4">
            <div>
                <p><span className="font-semibold text-gray-600">Dirección de Envío: </span>{deliveryNote.shippingAddress}</p>
            </div>
            <div>
                 <p><span className="font-semibold text-gray-600">Transportista: </span>{deliveryNote.carrierName || 'No especificado'}</p>
                 <p><span className="font-semibold text-gray-600">N° de Seguimiento: </span>{deliveryNote.trackingNumber || 'N/A'}</p>
            </div>
        </div>
      </section>
      
       <section className="mb-8">
        <h3 className="font-semibold text-lg text-gray-800 mb-2">Observaciones</h3>
        <p className="text-gray-700 text-sm p-4 border rounded-lg bg-gray-50 min-h-[60px]">
            {deliveryNote.notes || 'Sin observaciones.'}
        </p>
      </section>


      <footer className="text-center pt-8 mt-12 border-t">
        <div className="grid grid-cols-2 gap-12">
            <div className="border-t-2 border-gray-400 pt-2">
                <p className="font-semibold">Recibí Conforme</p>
                <p className="text-gray-500 text-sm">(Firma, aclaración y fecha)</p>
            </div>
             <div className="border-t-2 border-gray-400 pt-2">
                <p className="font-semibold">Despachado por</p>
                 <p className="text-gray-500 text-sm">({company.name})</p>
            </div>
        </div>
        <p className="text-center text-gray-400 text-xs mt-12">Documento no válido como factura.</p>
      </footer>
    </div>
  );
}
