
"use client";

import { Covenant, Promotion } from "./use-covenants";

interface OrderItem {
  quantity: number;
  unitPrice: number;
}

export function useOrderCalculator() {
  
  const calculateOrderTotals = (items: OrderItem[], covenant: Covenant | null) => {
    let subtotal = 0;
    let totalItems = 0;

    items.forEach(item => {
      subtotal += item.quantity * item.unitPrice;
      totalItems += item.quantity;
    });

    // 1. General Discount
    let discountAmount = 0;
    if (covenant?.discountPercentage) {
        discountAmount = subtotal * (covenant.discountPercentage / 100);
    }
    
    // 2. N+M Promotions Logic
    if (covenant?.promotions && covenant.promotions.length > 0) {
        // Create a flat array of all item prices, repeated by their quantity
        const allItemPrices = items.flatMap(item => Array(item.quantity).fill(item.unitPrice));
        allItemPrices.sort((a, b) => a - b); // Sort prices from cheapest to most expensive

        // Sort promotions from best to worst (more items required is better)
        const sortedPromotions = [...covenant.promotions].sort((a, b) => b.buyQuantity - a.buyQuantity);
        
        let remainingItemsCount = totalItems;
        let freeItemsCount = 0;

        for (const promo of sortedPromotions) {
            while (remainingItemsCount >= promo.buyQuantity) {
                remainingItemsCount -= promo.buyQuantity;
                freeItemsCount += promo.getQuantity;
            }
        }
        
        // The discount is the sum of the prices of the cheapest items
        for(let i = 0; i < freeItemsCount && i < allItemPrices.length; i++) {
            discountAmount += allItemPrices[i];
        }
    }


    const taxableAmount = subtotal - discountAmount;
    
    const taxRate = (covenant?.applyTax && covenant.taxRate) ? covenant.taxRate : 0;
    const taxAmount = taxableAmount * taxRate;
    
    const total = taxableAmount + taxAmount;

    return {
      subtotal,
      discountAmount,
      taxableAmount,
      taxAmount,
      taxRate,
      total,
      totalItems,
      freeShipping: covenant?.hasFreeShipping && covenant.freeShippingThreshold ? totalItems >= covenant.freeShippingThreshold : false,
    };
  };

  return { calculateOrderTotals };
}
