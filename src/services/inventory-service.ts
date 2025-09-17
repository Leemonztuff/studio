/**
 * @fileOverview Inventory Service
 *
 * This service is the single source of truth for all inventory (stock) operations.
 * It provides a clear and safe interface for committing, releasing, and dispatching stock
 * for both simple products and composite products (those with a recipe/composition).
 * All stock-related business logic should be centralized here.
 */
'use server';

import { doc, getDoc, increment, Transaction } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Product, ProductCompositionItem } from '@/hooks/use-products';
import type { Supply } from '@/hooks/use-supplies';

/**
 * Gets a reference to a product or supply document.
 * @param companyId - The ID of the company.
 * @param itemId - The ID of the product or supply.
 * @param itemType - The type of the item ('product' or 'supply').
 * @returns A DocumentReference for the specified item.
 */
const getItemRef = (companyId: string, itemId: string, itemType: 'product' | 'supply') => {
  const collectionName = itemType === 'product' ? 'products' : 'supplies';
  return doc(db, `companies/${companyId}/${collectionName}`, itemId);
};


/**
 * Commits stock for a list of items from a specific warehouse.
 * "Committing" means reserving stock without physically removing it.
 * This function finds the best warehouse to commit from.
 * 
 * @param transaction - The Firestore transaction object.
 * @param companyId - The ID of the company.
 * @param items - An array of items to commit.
 * @returns The ID of the warehouse from which stock was committed.
 */
export async function commitStock(
  transaction: Transaction,
  companyId: string,
  items: { productId: string; quantity: number }[]
): Promise<string> {
    
  // For simplicity, we'll find a single warehouse that can satisfy the entire order.
  // A more complex system might split commitments across warehouses.
  const productDetails: { product: Product; ref: any }[] = [];
  for(const item of items) {
      const productRef = getItemRef(companyId, item.productId, 'product');
      const productSnap = await transaction.get(productRef);
      if (!productSnap.exists()) throw new Error(`Producto no encontrado: ${item.productId}`);
      productDetails.push({ product: productSnap.data() as Product, ref: productRef });
  }

  // Find a warehouse with enough available stock for all items
  const firstProductWarehouses = Object.keys(productDetails[0].product.stock || {});
  const suitableWarehouse = firstProductWarehouses.find(whId => {
      return productDetails.every(({product}, i) => {
          const s = product.stock?.[whId];
          if (!s) return false;
          return (s.physical - s.committed) >= items[i].quantity;
      });
  });

  if (!suitableWarehouse) {
      throw new Error('Stock insuficiente para completar el pedido desde un único almacén.');
  }

  // Commit stock in that warehouse for all products
  for (let i = 0; i < productDetails.length; i++) {
    const { ref } = productDetails[i];
    const { quantity } = items[i];
    transaction.update(ref, {
      [`stock.${suitableWarehouse}.committed`]: increment(quantity)
    });
  }
  
  return suitableWarehouse;
}


/**
 * Releases committed stock for a list of items from a specific warehouse.
 * This is used when an order is cancelled, making the reserved stock available again.
 *
 * @param transaction - The Firestore transaction object.
 * @param companyId - The ID of the company.
 * @param items - An array of items to release.
 * @param warehouseId - The warehouse from which to release the stock.
 */
export async function releaseCommittedStock(
  transaction: Transaction,
  companyId: string,
  items: { productId: string; quantity: number }[],
  warehouseId: string
) {
  for (const item of items) {
    const productRef = getItemRef(companyId, item.productId, 'product');
    const productSnap = await transaction.get(productRef); // Read within transaction
    if (productSnap.exists() && (productSnap.data() as Product).stockTracking) {
      transaction.update(productRef, {
        [`stock.${warehouseId}.committed`]: increment(-item.quantity)
      });
    }
  }
}

/**
 * Dispatches stock for a list of items from a given warehouse.
 * "Dispatching" means physically decrementing the stock.
 * For sales, it also releases the commitment.
 *
 * @param transaction - The Firestore transaction object.
 * @param companyId - The ID of the company.
 * @param items - An array of items to dispatch. Can be products or supplies.
 * @param warehouseId - The warehouse from which stock is being dispatched.
 */
export async function dispatchStock(
  transaction: Transaction,
  companyId: string,
  items: { productId: string; itemType?: 'product' | 'supply'; quantity: number }[],
  warehouseId: string
) {
  for (const item of items) {
    // Default to 'product' if itemType is not provided for backward compatibility with sales flow
    const itemType = item.itemType || 'product';
    const itemRef = getItemRef(companyId, item.productId, itemType);
    const itemSnap = await transaction.get(itemRef);

    if (itemSnap.exists()) {
      const itemData = itemSnap.data() as Product | Supply;

      // Handle composite products (only products can have composition)
      if (itemType === 'product' && 'composition' in itemData && itemData.composition && itemData.composition.length > 0) {
        for (const component of itemData.composition) {
          const componentRef = getItemRef(companyId, component.supplyId, 'supply');
          const componentSnap = await transaction.get(componentRef);
          if (componentSnap.exists() && (componentSnap.data() as Supply).stockTracking) {
            const quantityToDecrement = component.quantity * item.quantity;
            transaction.update(componentRef, {
              [`stock.${warehouseId}.physical`]: increment(-quantityToDecrement)
            });
          }
        }
        // If it's a composite product being sold, also release its own commitment
        if (itemData.stockTracking) {
           transaction.update(itemRef, {
            [`stock.${warehouseId}.committed`]: increment(-item.quantity)
          });
        }
      } else if (itemData.stockTracking) {
        // Simple product or supply, decrement its own physical stock
        const stockUpdate: { [key: string]: any } = {
          [`stock.${warehouseId}.physical`]: increment(-item.quantity)
        };
        // If it's a product being sold, also release the commitment
        if (itemType === 'product') {
            stockUpdate[`stock.${warehouseId}.committed`] = increment(-item.quantity);
        }
        transaction.update(itemRef, stockUpdate);
      }
    }
  }
}


/**
 * Receives stock for a list of items into a given warehouse.
 * This is used for purchases or production completions.
 *
 * @param transaction - The Firestore transaction object.
 * @param companyId - The ID of the company.
 * @param items - An array of items to receive.
 * @param warehouseId - The warehouse where stock is being received.
 */
export async function receiveStock(
    transaction: Transaction,
    companyId: string,
    items: { itemId: string; itemType: 'product' | 'supply', quantity: number }[],
    warehouseId: string
) {
    for (const item of items) {
        const itemRef = getItemRef(companyId, item.itemId, item.itemType);
        const itemSnap = await transaction.get(itemRef);
        
        if (itemSnap.exists() && itemSnap.data().stockTracking) {
            transaction.update(itemRef, {
                [`stock.${warehouseId}.physical`]: increment(item.quantity)
            });
        }
    }
}
