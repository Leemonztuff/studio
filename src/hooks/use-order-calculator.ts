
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
        description: string;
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

    let finalDiscountAmount = 0;
    let freeItemsCount = 0;
    let freeItemsDescription = "";


    // 1. N+M Promotions Logic
    if (covenant?.promotions && covenant.promotions.length > 0) {
        const allItemPrices = items.flatMap(item => Array(item.quantity).fill(item.unitPrice));
        allItemPrices.sort((a, b) => a - b); // Sort from cheapest to most expensive

        const sortedPromotions = [...covenant.promotions].sort((a, b) => b.buyQuantity - a.buyQuantity);
        
        let remainingItemsCount = totalItems;
        
        for (const promo of sortedPromotions) {
            const numApplications = Math.floor(remainingItemsCount / promo.buyQuantity);
            if (numApplications > 0) {
                const itemsGivenFree = numApplications * promo.getQuantity;
                freeItemsCount += itemsGivenFree;
                remainingItemsCount -= numApplications * promo.buyQuantity;
                
                appliedPromotions.push({
                    type: 'buy_x_get_y',
                    description: `¡Promo ${promo.buyQuantity}+${promo.getQuantity} aplicada!`,
                    freeItems: {
                        quantity: itemsGivenFree,
                        description: `¡Llevas ${itemsGivenFree} de regalo!`
                    }
                });
            }
        }
        
        // The discount is the sum of the prices of the cheapest items
        for(let i = 0; i < freeItemsCount && i < allItemPrices.length; i++) {
            finalDiscountAmount += allItemPrices[i];
        }
    }

    // 2. General Discount
    if (covenant?.discountPercentage && covenant.discountPercentage > 0) {
        const discountValue = (subtotal - finalDiscountAmount) * (covenant.discountPercentage / 100);
        finalDiscountAmount += discountValue;
        appliedPromotions.push({
            type: 'discount',
            description: `Descuento general del ${covenant.discountPercentage}%`,
            discountAmount: discountValue
        });
    }

    const taxableAmount = subtotal - finalDiscountAmount;
    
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
      discountAmount: finalDiscountAmount,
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
