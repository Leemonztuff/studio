
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import { Client } from "@/hooks/use-clients";
import { Skeleton } from "./ui/skeleton";

interface RecentSalesProps {
  clients: Client[];
  loading: boolean;
}

export default function RecentSales({ clients, loading }: RecentSalesProps) {
  if (loading) {
    return (
      <div className="space-y-8">
        {Array.from({ length: 5 }).map((_, i) => (
           <div key={i} className="flex items-center">
            <Skeleton className="h-9 w-9 rounded-full" />
            <div className="ml-4 space-y-2">
              <Skeleton className="h-4 w-[100px]" />
              <Skeleton className="h-4 w-[150px]" />
            </div>
            <Skeleton className="ml-auto h-5 w-[60px]" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {clients.map((client) => (
        <div key={client.id} className="flex items-center">
          <Avatar className="h-9 w-9">
            <AvatarImage src={`https://picsum.photos/seed/${client.id}/36/36`} alt="Avatar" data-ai-hint="person face" />
            <AvatarFallback>{client.name.charAt(0)}</AvatarFallback>
          </Avatar>
          <div className="ml-4 space-y-1">
            <p className="text-sm font-medium leading-none">{client.name}</p>
            <p className="text-sm text-muted-foreground">{client.email || "Sin email"}</p>
          </div>
          <div className="ml-auto font-medium">${(client.totalSpent || 0).toFixed(2)}</div>
        </div>
      ))}
    </div>
  );
}
