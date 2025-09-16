
"use client";

import { Covenant, Promotion } from "./use-covenants";

interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface AppliedPromotion {
    type: 'buy_x_get_y' | 'discount' | 'free_shipping';
    description: string;
    discountAmount?: number;
    freeItems?: {
        quantity: number;
    };
}

export function useOrderCalculator() {
  
  const calculateOrderTotals = (items: OrderItem[], covenant: Covenant | null) => {
    let subtotal = 0;
    let totalItems = 0;
    const appliedPromotions: AppliedPromotion[] = [];

    items.forEach(item => {
      subtotal += item.quantity * item.unitPrice;
      totalItems += item.quantity;
    });

    let discountAmount = 0;
    let freeItemsCount = 0;

    // 1. N+M Promotions Logic (adds free items, does not discount price)
    if (covenant?.promotions && covenant.promotions.length > 0) {
        const sortedPromotions = [...covenant.promotions].sort((a, b) => b.buyQuantity - a.buyQuantity);
        
        let remainingItemsForPromo = totalItems;
        
        for (const promo of sortedPromotions) {
            const numApplications = Math.floor(remainingItemsForPromo / promo.buyQuantity);
            if (numApplications > 0) {
                const itemsGivenFree = numApplications * promo.getQuantity;
                freeItemsCount += itemsGivenFree;
                remainingItemsForPromo -= numApplications * promo.buyQuantity;
                
                appliedPromotions.push({
                    type: 'buy_x_get_y',
                    description: `Promo ${promo.buyQuantity}+${promo.getQuantity}`,
                    freeItems: {
                        quantity: itemsGivenFree,
                    }
                });
            }
        }
    }

    // 2. General Discount (applied on subtotal)
    if (covenant?.discountPercentage && covenant.discountPercentage > 0) {
        const discountValue = subtotal * (covenant.discountPercentage / 100);
        discountAmount += discountValue;
        appliedPromotions.push({
            type: 'discount',
            description: `Descuento del ${covenant.discountPercentage}%`,
        });
    }

    const taxableAmount = subtotal - discountAmount;
    
    const taxRate = (covenant?.applyTax && covenant.taxRate) ? covenant.taxRate : 0;
    const taxAmount = taxableAmount * taxRate;
    
    const total = taxableAmount + taxAmount;
    
    const freeShipping = covenant?.hasFreeShipping && covenant.freeShippingThreshold ? (totalItems + freeItemsCount) >= covenant.freeShippingThreshold : false;
    if (freeShipping) {
        appliedPromotions.push({
            type: 'free_shipping',
            description: '¡Envío Gratis!'
        });
    }

    return {
      subtotal,
      discountAmount,
      taxableAmount,
      taxAmount,
      taxRate,
      total,
      totalItems,
      totalItemsWithGift: totalItems + freeItemsCount,
      appliedPromotions,
      freeShipping,
    };
  };

  return { calculateOrderCalculator: calculateOrderTotals };
}
