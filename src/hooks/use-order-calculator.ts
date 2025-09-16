
"use client";

import { Covenant } from "./use-covenants";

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

    let discountAmount = 0;
    if (covenant?.discountPercentage) {
        discountAmount = subtotal * (covenant.discountPercentage / 100);
    }
    
    // N+M promotion logic (simplified: applies to cheapest items)
    if (covenant?.promoBuyQuantity && covenant.promoGetQuantity && totalItems >= covenant.promoBuyQuantity) {
        const sortedItems = [...items].sort((a, b) => a.unitPrice - b.unitPrice);
        let freeItemsCount = 0;
        let itemsConsidered = 0;
        
        while (itemsConsidered + covenant.promoBuyQuantity <= totalItems && freeItemsCount < covenant.promoGetQuantity) {
            let freebieValue = 0;
            // Find value of cheapest item to make free
            for (let i = 0; i < sortedItems.length; i++) {
                if (sortedItems[i].quantity > 0) {
                    freebieValue = sortedItems[i].unitPrice;
                    sortedItems[i].quantity -= 1; // Mark as "used" for this promo cycle
                    break;
                }
            }
            discountAmount += freebieValue;
            itemsConsidered += covenant.promoBuyQuantity;
            freeItemsCount++;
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
