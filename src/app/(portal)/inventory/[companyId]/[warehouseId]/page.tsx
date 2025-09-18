import { PublicInventoryCountForm } from "./inventory-count-form";

export default function PublicInventoryCountPage({ params }: { params: { companyId: string, warehouseId: string } }) {
  const { companyId, warehouseId } = params;

  return (
    <div className="container mx-auto p-4 sm:p-6 lg:p-8">
      <PublicInventoryCountForm companyId={companyId} warehouseId={warehouseId} />
    </div>
  );
}

// Enable dynamic rendering for this page
export const dynamic = 'force-dynamic';
