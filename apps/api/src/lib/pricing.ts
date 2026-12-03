import type { Coupon } from '@prisma/client';
import { round2 } from '../utils/helpers.js';

export interface PricedLine {
  productId: string;
  quantity: number;
  unitPrice: number;
  taxPercent: number;
  lineTotal: number;
}

export interface CartTotals {
  subtotal: number;
  discountTotal: number;
  deliveryCharge: number;
  taxTotal: number;
  grandTotal: number;
}

export const FREE_DELIVERY_THRESHOLD = 500;
export const STANDARD_DELIVERY = 40;
export const EXPRESS_DELIVERY = 80;

export function computeTotals(
  lines: PricedLine[],
  coupon: Coupon | null,
  deliveryOption: 'STANDARD' | 'EXPRESS' = 'STANDARD',
): CartTotals {
  const subtotal = round2(lines.reduce((sum, l) => sum + l.lineTotal, 0));
  const taxTotal = round2(
    lines.reduce((sum, l) => sum + (l.lineTotal * l.taxPercent) / 100, 0),
  );

  let discountTotal = 0;
  if (coupon) {
    if (coupon.type === 'PERCENTAGE') {
      discountTotal = round2((subtotal * Number(coupon.value)) / 100);
      if (coupon.maxDiscount) discountTotal = Math.min(discountTotal, Number(coupon.maxDiscount));
    } else {
      discountTotal = round2(Number(coupon.value));
    }
    discountTotal = Math.min(discountTotal, subtotal);
  }

  const baseDelivery =
    deliveryOption === 'EXPRESS'
      ? EXPRESS_DELIVERY
      : subtotal >= FREE_DELIVERY_THRESHOLD
        ? 0
        : STANDARD_DELIVERY;

  const grandTotal = round2(subtotal - discountTotal + baseDelivery + taxTotal);
  return { subtotal, discountTotal, deliveryCharge: baseDelivery, taxTotal, grandTotal };
}

export function lineTotal(unitPrice: number, quantity: number): number {
  return round2(unitPrice * quantity);
}

export function effectivePrice(price: number, discountPrice: number | null | undefined): number {
  if (discountPrice && discountPrice > 0 && discountPrice < price) return Number(discountPrice);
  return Number(price);
}