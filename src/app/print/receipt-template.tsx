
import { Receipt } from '@/hooks/use-receipts';
import { Client } from '@/hooks/use-clients';
import { format } from 'date-fns';
import { Company } from '@/hooks/use-company';

interface ReceiptTemplateProps {
  receipt: Receipt;
  client: Client | null;
  company: Company;
}

const numberToWords = (num: number): string => {
    // Basic implementation for converting number to words, can be expanded
    // This is just a placeholder
    const first = ['','uno ','dos ','tres ','cuatro ', 'cinco ','seis ','siete ','ocho ','nueve ','diez ','once ','doce ','trece ','catorce ','quince ','dieciseis ','diecisiete ','dieciocho ','diecinueve '];
    const tens = ['', '', 'veinti','treinta ','cuarenta ','cincuenta ','sesenta ','setenta ','ochenta ','noventa '];
    const hundreds = ['','ciento ','doscientos ','trescientos ','cuatrocientos ','quinientos ', 'seiscientos ','setecientos ','ochocientos ','novecientos '];
    
    if (num === 0) return 'cero';

    let words = '';
    
    const floorNum = Math.floor(num);
    
    if (floorNum >= 1000) {
        words += numberToWords(Math.floor(floorNum / 1000)) + 'mil ';
    }
    
    if ((floorNum % 1000) >= 100) {
        words += hundreds[Math.floor((floorNum % 1000) / 100)];
    }
    
    if ((floorNum % 100) > 0) {
        if ((floorNum % 100) < 20) {
            words += first[floorNum % 100];
        } else {
            words += tens[Math.floor((floorNum % 100) / 10)];
            if ((floorNum % 10) > 0) {
                 words += 'y ' + first[floorNum % 10];
            }
        }
    }

    const decimals = Math.round((num - floorNum) * 100);
    return words.trim() + ` con ${decimals.toString().padStart(2, '0')}/100`;
}


export function ReceiptTemplate({ receipt, client, company }: ReceiptTemplateProps) {
  
  const totalInWords = numberToWords(receipt.amount);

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
                  <h2 className="text-xl font-bold">RECIBO</h2>
                  <p className="font-mono">Nro: {receipt.receiptNumber}</p>
                  <p>Fecha: {format(receipt.date.toDate(), 'dd/MM/yyyy')}</p>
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
          <p><span className="font-bold">Recibí de:</span> {receipt.clientName}</p>
          <p><span className="font-bold">CUIT/DNI:</span> {client?.taxId || 'N/A'}</p>
        </div>
        <div>
          <p><span className="font-bold">La cantidad de pesos:</span> {totalInWords}</p>
        </div>
      </div>
      
      {/* Concept */}
      <div className="my-4">
         <p className="text-xs"><span className="font-bold">En concepto de:</span> {receipt.notes || `Pago de facturas.`}</p>
      </div>

       {/* Items Table */}
      <div className="my-4">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-gray-200 border-y border-gray-800">
              <th className="p-1 font-bold text-left">DESCRIPCIÓN</th>
              <th className="p-1 font-bold text-right w-32">IMPORTE</th>
            </tr>
          </thead>
          <tbody>
            {receipt.imputations.map((imp, i) => (
               <tr key={i} className="border-b border-gray-300">
                  <td className="p-1">{`Cancelación Factura N° ${imp.invoiceId.substring(0,8)}...`}</td>
                  <td className="p-1 text-right">${imp.amount.toFixed(2)}</td>
              </tr>
            ))}
            {/* Fill empty rows for consistent height */}
            {Array.from({ length: 10 - receipt.imputations.length }).map((_, i) => (
                <tr key={`empty-${i}`} className="border-b border-gray-300 h-6"><td colSpan={2}></td></tr>
            ))}
          </tbody>
          <tfoot className="font-bold">
            <tr className="border-y-2 border-gray-800">
                <td className="p-1 text-right">TOTAL:</td>
                <td className="p-1 text-right">${receipt.amount.toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>
      </div>


      {/* Footer */}
      <div className="flex justify-between items-end mt-12 text-xs">
          <div className="w-1/3 text-center">
             <div className="border-t border-gray-800 pt-1">Firma</div>
          </div>
          <div className="w-1/3 text-center">
             <div className="border-t border-gray-800 pt-1">Aclaración</div>
          </div>
           <div className="w-1/3 text-center">
             <p>Tipo de Doc</p>
             <div className="border-t border-gray-800 pt-1">Nro</div>
          </div>
      </div>
       <div className="text-center text-xs mt-4">
            <p className="font-bold text-gray-500">Documento no válido como factura</p>
        </div>
    </div>
  );
}
