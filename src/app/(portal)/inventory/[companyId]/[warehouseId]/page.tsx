
'use client';
import { useSearchParams, useParams } from 'next/navigation';
import { PublicInventoryCountForm } from "./inventory-count-form";
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { AlertCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.NEXT_PUBLIC_JWT_SECRET || 'your-default-secret';

export default function PublicInventoryCountPage() {
  const params = useParams();
  const companyId = params.companyId as string;
  const warehouseId = params.warehouseId as string;
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [isTokenValid, setIsTokenValid] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!token) {
        setIsLoading(false);
        setIsTokenValid(false);
        return;
    }
    try {
        jwt.verify(token, JWT_SECRET);
        // Optional: check claims inside the token if you added them
        setIsTokenValid(true);
    } catch (error) {
        console.error("Token validation failed:", error);
        setIsTokenValid(false);
    } finally {
        setIsLoading(false);
    }
  }, [token]);

  if (isLoading) {
      return null;
  }

  if (!isTokenValid) {
    return (
        <div className="container mx-auto p-4 sm:p-6 lg:p-8">
            <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Enlace no válido o expirado</AlertTitle>
                <AlertDescription>
                    El enlace para acceder a esta planilla de conteo de inventario no es válido o ha expirado. Por favor, solicita uno nuevo.
                </AlertDescription>
            </Alert>
        </div>
    );
  }

  return (
    <div className="container mx-auto p-4 sm:p-6 lg:p-8">
      <PublicInventoryCountForm companyId={companyId} warehouseId={warehouseId} />
    </div>
  );
}

// Enable dynamic rendering for this page
export const dynamic = 'force-dynamic';
