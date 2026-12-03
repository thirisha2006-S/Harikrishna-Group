import type { Product } from './types';

export function formatMoney(value: number): string {
  return `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function discountPercent(price: number, discountPrice?: number | null): number {
  if (!discountPrice || discountPrice >= price) return 0;
  return Math.round(((price - discountPrice) / price) * 100);
}

export function effectivePrice(product: Pick<Product, 'price' | 'discountPrice'>): number {
  if (product.discountPrice && product.discountPrice > 0 && product.discountPrice < product.price) {
    return Number(product.discountPrice);
  }
  return Number(product.price);
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  ORDER_PLACED: 'Order Placed',
  PAYMENT_CONFIRMED: 'Payment Confirmed',
  PROCESSING: 'Processing',
  PRESCRIPTION_VERIFICATION_PENDING: 'Prescription Verification Pending',
  PRESCRIPTION_APPROVED: 'Prescription Approved',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  REFUND_INITIATED: 'Refund Initiated',
};

export function statusColor(status: string): string {
  switch (status) {
    case 'DELIVERED':
      return 'bg-green-100 text-green-800';
    case 'CANCELLED':
      return 'bg-red-100 text-red-700';
    case 'SHIPPED':
    case 'OUT_FOR_DELIVERY':
      return 'bg-blue-100 text-blue-700';
    case 'PRESCRIPTION_VERIFICATION_PENDING':
      return 'bg-amber-100 text-amber-800';
    default:
      return 'bg-primary-100 text-primary-900';
  }
}