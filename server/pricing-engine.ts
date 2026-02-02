import type { PricingItem } from "@shared/schema";

interface LineItem {
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

interface PricingRules {
  discountRules?: Array<{ condition: string; discount: number }>;
  minimumOrder?: number;
  taxRate?: number;
}

interface PricingResult {
  lineItems: LineItem[];
  subtotal: number;
  discount: number;
  tax: number;
  totalAmount: number;
}

class PricingEngine {
  calculatePrice(
    extractedData: Record<string, unknown>,
    pricingItems: PricingItem[],
    rules?: PricingRules | null
  ): PricingResult {
    const lineItems: LineItem[] = [];
    let subtotal = 0;

    const itemsMap = new Map(pricingItems.map(item => [item.sku.toLowerCase(), item]));

    for (const [key, value] of Object.entries(extractedData)) {
      const matchedItem = this.findMatchingItem(key, value, pricingItems);
      
      if (matchedItem) {
        const quantity = this.extractQuantity(value);
        const baseCost = parseFloat(matchedItem.baseCost);
        const laborCost = parseFloat(matchedItem.laborCost || "0");
        const markupPct = parseFloat(matchedItem.markupPct || "0");
        const marginPct = parseFloat(matchedItem.marginPct || "0");

        let unitPrice = baseCost + laborCost;
        
        if (markupPct > 0) {
          unitPrice = unitPrice * (1 + markupPct / 100);
        }
        
        if (marginPct > 0 && marginPct < 100) {
          unitPrice = unitPrice / (1 - marginPct / 100);
        }

        const total = unitPrice * quantity;
        
        lineItems.push({
          sku: matchedItem.sku,
          name: matchedItem.name,
          quantity,
          unitPrice: Math.round(unitPrice * 100) / 100,
          total: Math.round(total * 100) / 100,
        });
        
        subtotal += total;
      }
    }

    if (lineItems.length === 0 && extractedData.items) {
      const items = Array.isArray(extractedData.items) ? extractedData.items : [extractedData.items];
      for (const item of items) {
        if (typeof item === "object" && item !== null) {
          const itemData = item as Record<string, unknown>;
          const quantity = typeof itemData.quantity === "number" ? itemData.quantity : 1;
          const price = typeof itemData.price === "number" ? itemData.price : 100;
          const name = typeof itemData.name === "string" ? itemData.name : "Service Item";
          
          lineItems.push({
            sku: `ITEM-${lineItems.length + 1}`,
            name,
            quantity,
            unitPrice: price,
            total: price * quantity,
          });
          subtotal += price * quantity;
        }
      }
    }

    if (lineItems.length === 0) {
      lineItems.push({
        sku: "SERVICE-001",
        name: "Consultation Service",
        quantity: 1,
        unitPrice: 100,
        total: 100,
      });
      subtotal = 100;
    }

    let discount = 0;
    if (rules?.discountRules) {
      for (const rule of rules.discountRules) {
        if (this.evaluateCondition(rule.condition, { subtotal, ...extractedData })) {
          discount += (subtotal * rule.discount) / 100;
        }
      }
    }

    const afterDiscount = subtotal - discount;
    const taxRate = rules?.taxRate || 0;
    const tax = (afterDiscount * taxRate) / 100;
    const totalAmount = afterDiscount + tax;

    const minimumOrder = rules?.minimumOrder || 0;
    const finalTotal = Math.max(totalAmount, minimumOrder);

    return {
      lineItems,
      subtotal: Math.round(subtotal * 100) / 100,
      discount: Math.round(discount * 100) / 100,
      tax: Math.round(tax * 100) / 100,
      totalAmount: Math.round(finalTotal * 100) / 100,
    };
  }

  private findMatchingItem(
    key: string,
    value: unknown,
    pricingItems: PricingItem[]
  ): PricingItem | undefined {
    const keyLower = key.toLowerCase();
    
    for (const item of pricingItems) {
      const skuLower = item.sku.toLowerCase();
      const nameLower = item.name.toLowerCase();
      
      if (skuLower === keyLower || nameLower.includes(keyLower) || keyLower.includes(nameLower)) {
        return item;
      }

      const metadata = item.metadataJson as Record<string, unknown> | null;
      if (metadata?.matchKeys) {
        const matchKeys = metadata.matchKeys as string[];
        if (matchKeys.some(mk => mk.toLowerCase() === keyLower)) {
          return item;
        }
      }
    }

    return undefined;
  }

  private extractQuantity(value: unknown): number {
    if (typeof value === "number") return value;
    if (typeof value === "string") {
      const num = parseFloat(value);
      return isNaN(num) ? 1 : num;
    }
    if (typeof value === "object" && value !== null) {
      const obj = value as Record<string, unknown>;
      if (typeof obj.quantity === "number") return obj.quantity;
      if (typeof obj.count === "number") return obj.count;
      if (typeof obj.amount === "number") return obj.amount;
    }
    return 1;
  }

  private evaluateCondition(condition: string, context: Record<string, unknown>): boolean {
    try {
      if (condition.includes("subtotal >")) {
        const match = condition.match(/subtotal\s*>\s*(\d+)/);
        if (match) {
          const threshold = parseFloat(match[1]);
          return (context.subtotal as number) > threshold;
        }
      }

      if (condition.includes("quantity >")) {
        const match = condition.match(/quantity\s*>\s*(\d+)/);
        if (match) {
          const threshold = parseFloat(match[1]);
          const quantity = context.quantity as number | undefined;
          return quantity !== undefined && quantity > threshold;
        }
      }

      return false;
    } catch {
      return false;
    }
  }
}

export const pricingEngine = new PricingEngine();
