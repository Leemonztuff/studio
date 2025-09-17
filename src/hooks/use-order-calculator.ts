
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
        productId: string;
        quantity: number;
    };
}

export function useOrderCalculator() {
  
  const calculateOrderTotals = (items: OrderItem[], covenant: Covenant | null) => {
    let subtotal = 0;
    let totalItems = 0;
    const appliedPromotions: AppliedPromotion[] = [];
    const freeItemsByProduct: Record<string, number> = {};

    items.forEach(item => {
      subtotal += item.quantity * item.unitPrice;
      totalItems += item.quantity;
    });

    let discountAmount = 0;
    let totalFreeItems = 0;

    // 1. N+M Promotions Logic (applies per product)
    if (covenant?.promotions && covenant.promotions.length > 0) {
        const sortedPromotions = [...covenant.promotions].sort((a, b) => b.buyQuantity - a.buyQuantity);
        
        items.forEach(item => {
            let remainingQuantity = item.quantity;
            for (const promo of sortedPromotions) {
                // Correct logic: A "6+1" promo completes a cycle of 7 items.
                const cycleLength = promo.buyQuantity + promo.getQuantity;
                const numApplications = Math.floor(remainingQuantity / cycleLength);

                if (numApplications > 0) {
                    const itemsGivenFree = numApplications * promo.getQuantity;
                    totalFreeItems += itemsGivenFree;
                    
                    // The discount is the value of the free items.
                    const discountFromPromo = itemsGivenFree * item.unitPrice;
                    discountAmount += discountFromPromo;

                    // This is for chaining promotions, not relevant for subtotal.
                    remainingQuantity -= numApplications * cycleLength;
                    
                    if (!freeItemsByProduct[item.productId]) {
                        freeItemsByProduct[item.productId] = 0;
                    }
                    freeItemsByProduct[item.productId] += itemsGivenFree;
                    
                    appliedPromotions.push({
                        type: 'buy_x_get_y',
                        description: `Promo ${promo.buyQuantity}+${promo.getQuantity} on ${item.productName}`,
                        freeItems: {
                            productId: item.productId,
                            quantity: itemsGivenFree,
                        },
                        // We can also add the discount amount here for clarity in the UI
                        discountAmount: discountFromPromo
                    });
                }
            }
        });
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
    
    const freeShipping = covenant?.hasFreeShipping && covenant.freeShippingThreshold ? (totalItems + totalFreeItems) >= covenant.freeShippingThreshold : false;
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
      totalItemsWithGift: totalItems + totalFreeItems,
      appliedPromotions,
      freeItemsByProduct,
      freeShipping,
    };
  };

  return { calculateOrderCalculator: calculateOrderTotals };
}
