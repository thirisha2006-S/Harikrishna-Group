'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import { Minus, Plus, Trash2, Tag } from 'lucide-react';
import { Protected } from '@/components/Protected';
import { EmptyState, PageHeader, Spinner } from '@/components/ui';
import { useStore } from '@/context/StoreContext';
import { useToast } from '@/context/ToastContext';
import { formatMoney } from '@/lib/format';

function CartInner() {
  const { cart, loadingCart, updateCartItem, removeCartItem, applyCoupon, removeCoupon } = useStore();
  const { toast } = useToast();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  if (loadingCart && !cart) {
    return <div className="flex justify-center py-20"><Spinner /></div>;
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6">
        <PageHeader title="Shopping Cart" />
        <EmptyState
          title="Your cart is empty"
          description="Browse our marketplace and add products you love."
          action={<Link href="/products" className="btn-primary">Start Shopping</Link>}
        />
      </div>
    );
  }

  const onQty = async (productId: string, quantity: number) => {
    if (quantity < 1) return;
    setBusy(true);
    try {
      await updateCartItem(productId, quantity);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const onRemove = async (productId: string) => {
    setBusy(true);
    try {
      await removeCartItem(productId);
      toast('Removed from cart', 'info');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const onCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    try {
      await applyCoupon(code.trim());
      toast('Coupon applied');
      setCode('');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <PageHeader title="Shopping Cart" subtitle={`${cart.count} item(s)`} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {cart.items.map((item) => (
            <div key={item.id} className="card flex gap-4 p-4">
              <Link href={`/products/${item.slug}`} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-gray-50">
                {item.image ? <Image src={item.image} alt={item.name} fill sizes="96px" className="object-cover" /> : <div className="flex h-full items-center justify-center text-2xl">🐾</div>}
              </Link>
              <div className="flex flex-1 flex-col">
                <div className="flex justify-between gap-2">
                  <Link href={`/products/${item.slug}`} className="line-clamp-2 text-sm font-medium text-gray-900 hover:text-primary-800">{item.name}</Link>
                  <button onClick={() => onRemove(item.productId)} className="text-gray-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                </div>
                {item.requiresPrescription && <span className="mt-1 badge w-fit bg-amber-100 text-amber-800">Rx Required</span>}
                {!item.inStock && <span className="mt-1 text-xs text-red-600">Insufficient stock</span>}
                <div className="mt-auto flex items-end justify-between">
                  <div className="flex items-center rounded-lg border border-gray-300">
                    <button disabled={busy} onClick={() => onQty(item.productId, item.quantity - 1)} className="p-1.5"><Minus className="h-3.5 w-3.5" /></button>
                    <span className="w-8 text-center text-sm">{item.quantity}</span>
                    <button disabled={busy} onClick={() => onQty(item.productId, item.quantity + 1)} className="p-1.5"><Plus className="h-3.5 w-3.5" /></button>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-gray-900">{formatMoney(item.lineTotal)}</p>
                    {item.price < item.originalPrice && <p className="text-xs text-gray-400 line-through">{formatMoney(item.originalPrice * item.quantity)}</p>}
                  </div>
                </div>
              </div>
            </div>
          ))}

          <form onSubmit={onCoupon} className="card flex gap-2 p-4">
            <div className="relative flex-1">
              <Tag className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Enter coupon code" className="input pl-9" />
            </div>
            <button disabled={busy} className="btn-primary">Apply</button>
            {cart.coupon && (
              <button type="button" onClick={() => removeCoupon()} className="btn-outline">
                Remove {cart.coupon.code}
              </button>
            )}
          </form>
        </div>

        <div className="lg:col-span-1">
          <div className="card sticky top-28 p-5">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">Order Summary</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">Subtotal</span><span>{formatMoney(cart.totals.subtotal)}</span></div>
              {cart.totals.discountTotal > 0 && (
                <div className="flex justify-between text-green-700"><span>Discount</span><span>− {formatMoney(cart.totals.discountTotal)}</span></div>
              )}
              <div className="flex justify-between"><span className="text-gray-500">Delivery</span><span>{cart.totals.deliveryCharge === 0 ? 'FREE' : formatMoney(cart.totals.deliveryCharge)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Taxes</span><span>{formatMoney(cart.totals.taxTotal)}</span></div>
              <div className="mt-2 flex justify-between border-t border-gray-100 pt-2 text-base font-semibold">
                <span>Total</span><span>{formatMoney(cart.totals.grandTotal)}</span>
              </div>
            </div>
            <Link href="/checkout" className="btn-primary mt-5 w-full">Proceed to Checkout</Link>
            <Link href="/products" className="btn-outline mt-2 w-full">Continue Shopping</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CartPage() {
  return (
    <Protected>
      <CartInner />
    </Protected>
  );
}