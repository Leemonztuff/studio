
"use client";

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface ShippingLabelProps {
    companyName?: string;
    customerName: string;
    customerTaxId?: string;
    shippingAddress: string;
    notes?: string;
    packageCount: number;
    totalPackages: number;
    qrData: string;
}

export default function ShippingLabel({
    companyName,
    customerName,
    customerTaxId,
    shippingAddress,
    notes,
    packageCount,
    totalPackages,
    qrData,
}: ShippingLabelProps) {
    const [qrCodeUrl, setQrCodeUrl] = useState('');

    useEffect(() => {
        QRCode.toDataURL(qrData, {
             errorCorrectionLevel: 'M',
             margin: 2,
             scale: 4,
            })
            .then(url => {
                setQrCodeUrl(url);
            })
            .catch(err => {
                console.error('Failed to generate QR code', err);
            });
    }, [qrData]);

    return (
        <div className="p-4 border-2 border-dashed border-gray-400 rounded-lg break-inside-avoid mb-4">
            <div className="grid grid-cols-3 gap-4 items-center">
                <div className="col-span-1 flex flex-col items-center justify-center text-center">
                    <h3 className="font-bold text-lg">{companyName || "Mi Empresa"}</h3>
                    {qrCodeUrl ? (
                         <img src={qrCodeUrl} alt="QR Code" className="w-28 h-28 mt-2" />
                    ) : (
                        <div className="w-28 h-28 mt-2 bg-gray-200 animate-pulse" />
                    )}
                </div>
                <div className="col-span-2">
                    <p className="font-bold text-lg text-blue-700">{customerName}</p>
                    {customerTaxId && <p className="text-xs">CUIT/CUIL: {customerTaxId}</p>}
                    <p className="text-sm mt-1"><span className="font-semibold">DIRECCIÓN:</span> {shippingAddress}</p>
                    {notes && <p className="text-xs mt-1"><span className="font-semibold">NOTAS:</span> {notes}</p>}
                </div>
            </div>
            <div className="flex justify-end mt-2">
                <span className="px-3 py-1 bg-gray-700 text-white text-sm font-semibold rounded">
                    Bulto {packageCount} de {totalPackages}
                </span>
            </div>
        </div>
    );
}
