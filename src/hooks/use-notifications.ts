
"use client";

import { useState, useEffect, useCallback } from 'react';
import { collection, query, orderBy, onSnapshot, limit, Timestamp, writeBatch, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useCompany } from './use-company';
import { useToast } from './use-toast';
import { BellRing } from 'lucide-react';

export interface Notification {
    id: string;
    title: string;
    body: string;
    link?: string;
    read: boolean;
    createdAt: Timestamp;
    action?: 'approve_inventory_adjustment';
    actionPayload?: {
        adjustmentId: string;
    };
}

export function useNotifications() {
    const { activeCompany } = useCompany();
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const { toast } = useToast();

    useEffect(() => {
        if (!activeCompany) {
            setNotifications([]);
            setLoading(false);
            return;
        }

        setLoading(true);
        const notificationsRef = collection(db, `companies/${activeCompany.id}/notifications`);
        const q = query(notificationsRef, orderBy('createdAt', 'desc'), limit(50));

        let isFirstLoad = true;

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedNotifications: Notification[] = [];
            snapshot.forEach(doc => {
                fetchedNotifications.push({ id: doc.id, ...doc.data() } as Notification);
            });
            
            // Logic to only show toast for new notifications, not on initial load
            if (!isFirstLoad) {
                const oldNotifications = new Set(notifications.map(n => n.id));
                const newNotification = fetchedNotifications.find(n => !oldNotifications.has(n.id) && !n.read);

                if (newNotification) {
                    toast({
                        title: (
                            <div className="flex items-center gap-2">
                                <BellRing className="h-5 w-5" />
                                <span className="font-bold">{newNotification.title}</span>
                            </div>
                        ),
                        description: newNotification.body,
                    });
                }
            }
            
            setNotifications(fetchedNotifications);
            setLoading(false);
            isFirstLoad = false;

        }, (error) => {
            console.error("Error fetching notifications:", error);
            setLoading(false);
        });

        return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeCompany]);

    const markAllAsRead = useCallback(async () => {
        if (!activeCompany) return;

        const notificationsRef = collection(db, `companies/${activeCompany.id}/notifications`);
        const batch = writeBatch(db);
        notifications.forEach(notification => {
            if (!notification.read) {
                const docRef = doc(notificationsRef, notification.id);
                batch.update(docRef, { read: true });
            }
        });

        try {
            await batch.commit();
        } catch (error) {
            console.error("Error marking notifications as read:", error);
            toast({
                title: "Error",
                description: "No se pudieron marcar las notificaciones como leídas.",
                variant: "destructive"
            });
        }
    }, [activeCompany, notifications, toast]);

    return { notifications, loading, markAllAsRead };
}
