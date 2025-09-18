
"use client";

import { useState, useEffect, useCallback } from 'react';
import { collection, doc, getDoc, getDocs, runTransaction, serverTimestamp, query, orderBy, limit, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Company } from './use-company';
import type { Product } from './use-products';
import type { Supply } from './use-supplies';
import type { Warehouse } from './use-warehouses';
import { InventoryAdjustment, AdjustmentItem } from './use-inventory-adjustments';
import { useToast } from './use-toast';


const generateAdjustmentNumber = async (companyId: string): Promise<string> => {
    const adjustmentsCollectionRef = collection(db, `companies/${companyId}/inventory_adjustments`);
    const q = query(adjustmentsCollectionRef, orderBy("adjustmentNumber", "desc"), limit(1));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return "AJ-00001";
    }
    const lastNumberStr = querySnapshot.docs[0].data().adjustmentNumber;
    if (!lastNumberStr || !lastNumberStr.includes('-')) return "AJ-00001";
    
    const lastNum = parseInt(lastNumberStr.split("-")[1], 10);
    if (isNaN(lastNum)) {
        return "AJ-00001";
    }
    const newNum = (lastNum + 1).toString().padStart(5, "0");
    return `AJ-${newNum}`;
};

export interface StockItem {
    id: string;
    name: string;
    type: 'product' | 'supply';
    currentStock: number;
}

export function usePublicInventory(companyId: string, warehouseId: string) {
    const [company, setCompany] = useState<Company | null>(null);
    const [warehouse, setWarehouse] = useState<Warehouse | null>(null);
    const [items, setItems] = useState<StockItem[]>([]);
    const [loading, setLoading] = useState(true);
    const { toast } = useToast();

    useEffect(() => {
        if (!companyId || !warehouseId) {
            setLoading(false);
            return;
        }

        const fetchData = async () => {
            try {
                setLoading(true);
                const companyRef = doc(db, `companies/${companyId}/info`, 'data');
                const warehouseRef = doc(db, `companies/${companyId}/warehouses`, warehouseId);

                const [companySnap, warehouseSnap] = await Promise.all([
                    getDoc(companyRef),
                    getDoc(warehouseRef),
                ]);

                if (!companySnap.exists()) throw new Error("Empresa no encontrada.");
                if (!warehouseSnap.exists()) throw new Error("Almacén no encontrado.");

                setCompany({ id: companyId, ...companySnap.data() } as Company);
                setWarehouse({ id: warehouseId, ...warehouseSnap.data() } as Warehouse);
                
                const productsRef = collection(db, `companies/${companyId}/products`);
                const suppliesRef = collection(db, `companies/${companyId}/supplies`);

                const [productsSnap, suppliesSnap] = await Promise.all([
                    getDocs(query(productsRef, where('stockTracking', '==', true))),
                    getDocs(query(suppliesRef, where('stockTracking', '==', true))),
                ]);

                const stockItems: StockItem[] = [];

                productsSnap.forEach(docSnap => {
                    const product = docSnap.data() as Product;
                    const stock = product.stock?.[warehouseId];
                    if (stock) {
                         stockItems.push({
                            id: docSnap.id,
                            name: product.name,
                            type: 'product',
                            currentStock: stock.physical || 0
                        });
                    }
                });

                suppliesSnap.forEach(docSnap => {
                    const supply = docSnap.data() as Supply;
                    const stock = supply.stock?.[warehouseId];
                     if (stock) {
                        stockItems.push({
                            id: docSnap.id,
                            name: supply.name,
                            type: 'supply',
                            currentStock: stock || 0
                        });
                    }
                });

                setItems(stockItems.sort((a,b) => a.name.localeCompare(b.name)));

            } catch (error) {
                console.error("Error fetching public inventory data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [companyId, warehouseId]);

     const submitInventoryCount = useCallback(async (formData: { items: { itemId: string, itemType: 'product' | 'supply', itemName: string, countedQuantity: number }[], notes?: string }) => {
        if (!companyId || !warehouseId || !warehouse) throw new Error("Missing required data.");

        try {
            const adjustmentNumber = await generateAdjustmentNumber(companyId);
            
             await runTransaction(db, async (transaction) => {
                const adjustmentItems: AdjustmentItem[] = [];

                for (const item of formData.items) {
                    const itemRef = doc(db, `companies/${companyId}/${item.itemType}s`, item.itemId);
                    const itemSnap = await transaction.get(itemRef);

                    if (!itemSnap.exists()) throw new Error(`Item ${item.itemName} not found.`);
                    
                    const itemData = itemSnap.data() as Product | Supply;
                    const stock = item.itemType === 'product' ? (itemData as Product).stock?.[warehouseId]?.physical : (itemData as Supply).stock?.[warehouseId];
                    const previousQuantity = stock || 0;
                    const variance = item.countedQuantity - previousQuantity;
                    
                    if (variance !== 0) { // Only include items with differences
                        adjustmentItems.push({
                            ...item,
                            previousQuantity,
                            variance,
                        });
                    }
                }

                if (adjustmentItems.length === 0) {
                  toast({ title: "Sin Novedades", description: "El stock contado coincide con el del sistema. No se requiere ajuste."});
                  return; // Stop transaction if no changes
                }

                const newAdjustmentRef = doc(collection(db, `companies/${companyId}/inventory_adjustments`));
                const newAdjustment: Omit<InventoryAdjustment, 'id' | 'createdAt'> = {
                    adjustmentNumber,
                    warehouseId,
                    warehouseName: warehouse.name,
                    date: Timestamp.now(),
                    status: 'pending_approval',
                    notes: formData.notes,
                    items: adjustmentItems,
                };
                
                transaction.set(newAdjustmentRef, { ...newAdjustment, createdAt: serverTimestamp() });
                
                const notificationSummary = adjustmentItems.map(i => `${i.itemName}: ${i.previousQuantity} -> ${i.countedQuantity}`).join(', ');
                const notificationRef = doc(collection(db, `companies/${companyId}/notifications`));
                transaction.set(notificationRef, {
                  title: `Nuevo conteo en ${warehouse.name}`,
                  body: `Se ha registrado un nuevo conteo con diferencias: ${notificationSummary.substring(0, 100)}...`,
                  action: 'approve_inventory_adjustment',
                  actionPayload: { adjustmentId: newAdjustmentRef.id },
                  read: false,
                  createdAt: serverTimestamp(),
                });
            });
            
             toast({
                title: "Conteo Enviado",
                description: `Se ha enviado el conteo para su aprobación.`,
            });
            return true;

        } catch (error: any) {
            console.error("Error submitting inventory count:", error);
            toast({
                title: "Error al Enviar",
                description: error.message || "No se pudo guardar el conteo.",
                variant: "destructive",
            });
            throw error;
        }

    }, [companyId, warehouseId, warehouse, toast]);

    return { company, warehouse, items, loading, submitInventoryCount };
}
