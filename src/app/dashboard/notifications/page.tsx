
"use client";

import { useNotifications, Notification } from "@/hooks/use-notifications.tsx";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BellOff, BellRing, Check, CheckCircle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { approveInventoryAdjustment } from "@/ai/flows/approve-inventory-adjustment-flow";


export default function NotificationsPage() {
  const { notifications, loading, markAllAsRead } = useNotifications();
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const { toast } = useToast();

  const unreadCount = notifications.filter(n => !n.read).length;

  const handleApproveAdjustment = async (adjustmentId: string) => {
    setApprovingId(adjustmentId);
    try {
      const result = await approveInventoryAdjustment({ adjustmentId });
      if (result.success) {
        toast({ title: "Ajuste Aprobado", description: result.message });
      } else {
        throw new Error(result.message);
      }
    } catch (error: any) {
      toast({ title: "Error al Aprobar", description: error.message, variant: "destructive" });
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <div className="flex-1 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold md:text-2xl font-headline">Notificaciones</h1>
        <Button onClick={markAllAsRead} disabled={unreadCount === 0}>
          <Check className="mr-2 h-4 w-4" />
          Marcar todas como leídas
        </Button>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Historial de Notificaciones</CardTitle>
          <CardDescription>
            Aquí puedes ver todas las notificaciones de eventos importantes de tu empresa.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center space-x-4 p-4 border-b">
                   <Skeleton className="h-6 w-6 rounded-full" />
                   <div className="space-y-2">
                       <Skeleton className="h-4 w-48" />
                       <Skeleton className="h-4 w-64" />
                   </div>
                </div>
              ))
            ) : notifications.length > 0 ? (
              notifications.map((notification) => (
                <div key={notification.id} className={`p-4 border-b last:border-b-0 ${notification.read ? 'opacity-70' : 'bg-accent/50'}`}>
                  <div className="flex items-start gap-4">
                    <BellRing className="h-5 w-5 text-primary mt-1 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="font-semibold">{notification.title}</p>
                      <p className="text-sm text-muted-foreground">{notification.body}</p>
                      {notification.link && notification.action !== 'approve_inventory_adjustment' && (
                        <Button variant="link" asChild className="p-0 h-auto mt-1">
                            <Link href={notification.link}>Ver detalle</Link>
                        </Button>
                      )}
                      {notification.action === 'approve_inventory_adjustment' && notification.actionPayload?.adjustmentId && (
                         <Button
                            size="sm"
                            className="mt-2"
                            onClick={() => handleApproveAdjustment(notification.actionPayload.adjustmentId)}
                            disabled={approvingId === notification.actionPayload.adjustmentId}
                          >
                           <CheckCircle className="mr-2 h-4 w-4" />
                           {approvingId === notification.actionPayload.adjustmentId ? 'Procesando...' : 'Aprobar y Aplicar Ajuste'}
                         </Button>
                      )}
                      <p className="text-xs text-muted-foreground mt-2">
                        {formatDistanceToNow(notification.createdAt.toDate(), { addSuffix: true, locale: es })}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-12">
                <BellOff className="mx-auto h-12 w-12 text-muted-foreground" />
                <h3 className="mt-4 text-lg font-medium">Todo en calma</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  No tienes notificaciones por ahora.
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
