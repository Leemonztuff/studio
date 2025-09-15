
'use client';
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import React, { useEffect, useState } from "react";
import "../globals.css";

export default function PrintLayout({ children }: { children: React.ReactNode }) {
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    const handleBeforePrint = () => setIsPrinting(true);
    const handleAfterPrint = () => setIsPrinting(false);

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);

    // Automatically trigger print when the component mounts
    // Use a timeout to ensure content is rendered before printing
    const timer = setTimeout(() => {
        window.print();
    }, 500);


    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, []);

  const handlePrint = () => {
    window.print();
  };
  
  return (
    <html lang="es">
      <body className="bg-gray-100">
        <main className="p-4 sm:p-8">
          {!isPrinting && (
            <div className="mb-4 flex justify-end gap-2 print:hidden">
              <Button onClick={handlePrint}>
                <Printer className="mr-2" />
                Imprimir de Nuevo
              </Button>
            </div>
          )}
          <div className="max-w-4xl mx-auto bg-white shadow-lg rounded-sm">
            {children}
          </div>
        </main>
      </body>
    </html>
  );
}
