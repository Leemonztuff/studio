
import { PublicOrderForm } from "./order-form-public";

export default function ClientPortalPage({ params }: { params: { clientId: string } }) {
  const { clientId } = params;

  // Assuming you are running this on a domain that can be configured
  // For a real app, the companyId might come from a subdomain or another part of the URL
  // We will hardcode it for now, but this is a critical point for a real multi-tenant app.
  const companyId = "sYWfktCqySGzr2BMRx0G"; // Replace with dynamic logic in a real app

  return (
    <div className="container mx-auto p-4 sm:p-6 lg:p-8">
      <PublicOrderForm companyId={companyId} clientId={clientId} />
    </div>
  );
}

// Enable dynamic rendering for this page
export const dynamic = 'force-dynamic';
