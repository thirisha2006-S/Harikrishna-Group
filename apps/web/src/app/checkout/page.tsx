'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { MapPin, Plus, Upload, ShieldCheck } from 'lucide-react';
import { Protected } from '@/components/Protected';
import { EmptyState, PageHeader, Spinner } from '@/components/ui';
import { useStore } from '@/context/StoreContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api } from '@/lib/api';
import type { Address } from '@/lib/types';
import { formatMoney } from '@/lib/format';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const PAYMENTS = [
  { value: 'UPI', label: 'UPI', desc: 'Google Pay, PhonePe, Paytm' },
  { value: 'RAZORPAY', label: 'Razorpay', desc: 'Cards, Netbanking, Wallets' },
  { value: 'CARD', label: 'Credit / Debit Card', desc: 'Via secure gateway' },
  { value: 'NETBANKING', label: 'Net Banking', desc: 'All major banks' },
  { value: 'COD', label: 'Cash on Delivery', desc: 'Pay when you receive' },
];

function loadRazorpay(): Promise<void> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.body.appendChild(script);
  });
}

function CheckoutInner() {
  const router = useRouter();
  const { cart, refreshCart } = useStore();
  const { user } = useAuth();
  const { toast } = useToast();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<string>('');
  const [showAdd, setShowAdd] = useState(false);
  const [delivery, setDelivery] = useState<'STANDARD' | 'EXPRESS'>('STANDARD');
  const [payment, setPayment] = useState('COD');
  const [placing, setPlacing] = useState(false);
  const [rxFile, setRxFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [newAddress, setNewAddress] = useState({ fullName: '', phone: '', line1: '', city: '', state: '', postalCode: '' });

  const needsRx = cart?.items.some((i) => i.requiresPrescription) ?? false;

  useEffect(() => {
    api.addresses().then((r) => {
      setAddresses(r.data);
      const def = r.data.find((a) => a.isDefault) ?? r.data[0];
      if (def) setSelectedAddress(def.id);
    }).catch(() => {});
  }, []);

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6">
        <EmptyState title="Your cart is empty" action={<Link href="/products" className="btn-primary">Shop Now</Link>} />
      </div>
    );
  }

  const saveNewAddress = async () => {
    try {
      const res = await api.createAddress({ ...newAddress, label: 'Home', isDefault: addresses.length === 0, country: 'India' });
      const list = await api.addresses();
      setAddresses(list.data);
      setSelectedAddress((res as { data: Address }).data.id);
      setShowAdd(false);
      setNewAddress({ fullName: '', phone: '', line1: '', city: '', state: '', postalCode: '' });
      toast('Address added');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const uploadRx = async (): Promise<string | null> => {
    if (!rxFile) return null;
    setUploading(true);
    try {
      const res = await api.upload(rxFile);
      return res.data.url;
    } catch (err) {
      toast((err as Error).message, 'error');
      return null;
    } finally {
      setUploading(false);
    }
  };

  const placeOrder = async () => {
    if (!selectedAddress) {
      toast('Please select a delivery address', 'error');
      return;
    }
    setPlacing(true);
    try {
      let prescriptionDocumentUrl: string | null = null;
      if (needsRx) {
        prescriptionDocumentUrl = await uploadRx();
        if (!prescriptionDocumentUrl) {
          setPlacing(false);
          toast('Prescription upload is required', 'error');
          return;
        }
      }

      const res = await api.checkout({
        addressId: selectedAddress,
        deliveryOption: delivery,
        paymentMethod: payment,
        couponCode: cart.coupon?.code ?? null,
        prescriptionDocumentUrl,
      });

      const razorpayOrder = res.data.razorpayOrder;
      const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

      if (payment !== 'COD' && razorpayOrder && keyId) {
        await loadRazorpay();
        await new Promise<void>((resolve) => {
          const rzp = new window.Razorpay!({
            key: keyId,
            order_id: razorpayOrder.id,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            name: 'Hare Krishna Group',
            description: `Order ${res.data.order.orderNumber}`,
            handler: async (response: Record<string, string>) => {
              try {
                await api.verifyPayment({
                  orderId: res.data.order.id,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                });
                toast('Payment successful');
              } catch (err) {
                toast((err as Error).message, 'error');
              }
              resolve();
            },
            modal: { ondismiss: () => resolve() },
          });
          rzp.open();
        });
      } else if (payment !== 'COD' && !razorpayOrder) {
        toast('Online payment gateway is not configured. Please use Cash on Delivery.', 'error');
        setPlacing(false);
        return;
      }

      await refreshCart();
      router.push(`/orders/${res.data.order.id}?placed=1`);
    } catch (err) {
      toast((err as Error).message, 'error');
      setPlacing(false);
    }
  };

  const deliveryCharge =
    delivery === 'EXPRESS' ? 80 : cart.totals.subtotal >= 500 ? 0 : 40;
  const grandTotal = cart.totals.subtotal - cart.totals.discountTotal + deliveryCharge + cart.totals.taxTotal;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <PageHeader title="Checkout" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Address */}
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-semibold text-gray-900"><MapPin className="h-4 w-4" /> Delivery Address</h2>
              <button onClick={() => setShowAdd((v) => !v)} className="text-sm font-medium text-primary-800">
                <Plus className="mr-1 inline h-4 w-4" /> Add new
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {addresses.map((a) => (
                <label key={a.id} className={`cursor-pointer rounded-lg border p-3 text-sm ${selectedAddress === a.id ? 'border-primary-600 bg-primary-50' : 'border-gray-200'}`}>
                  <div className="flex items-center gap-2">
                    <input type="radio" name="addr" checked={selectedAddress === a.id} onChange={() => setSelectedAddress(a.id)} />
                    <span className="font-medium">{a.label}</span>
                    {a.isDefault && <span className="badge bg-primary-100 text-primary-900">Default</span>}
                  </div>
                  <p className="mt-1 text-gray-700">{a.fullName} · {a.phone}</p>
                  <p className="text-gray-500">{a.line1}, {a.city}, {a.state} - {a.postalCode}</p>
                </label>
              ))}
            </div>

            {showAdd && (
              <div className="mt-3 grid gap-2 rounded-lg bg-gray-50 p-3 sm:grid-cols-2">
                <input className="input" placeholder="Full name" value={newAddress.fullName} onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })} />
                <input className="input" placeholder="Phone" value={newAddress.phone} onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })} />
                <input className="input sm:col-span-2" placeholder="Address line 1" value={newAddress.line1} onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })} />
                <input className="input" placeholder="City" value={newAddress.city} onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })} />
                <input className="input" placeholder="State" value={newAddress.state} onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })} />
                <input className="input" placeholder="Postal code" value={newAddress.postalCode} onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })} />
                <button onClick={saveNewAddress} className="btn-primary sm:col-span-2">Save Address</button>
              </div>
            )}
          </div>

          {/* Prescription */}
          {needsRx && (
            <div className="card border-amber-200 bg-amber-50 p-5">
              <h2 className="mb-2 flex items-center gap-2 font-semibold text-amber-900"><ShieldCheck className="h-4 w-4" /> Prescription Required</h2>
              <p className="mb-3 text-sm text-amber-800">Your cart contains prescription-only products. Upload a valid prescription to proceed. The order will be fulfilled only after verification.</p>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-amber-400 bg-white p-3 text-sm">
                <Upload className="h-4 w-4" />
                {rxFile ? rxFile.name : 'Choose prescription file (image or PDF)'}
                <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => setRxFile(e.target.files?.[0] ?? null)} />
              </label>
            </div>
          )}

          {/* Delivery */}
          <div className="card p-5">
            <h2 className="mb-3 font-semibold text-gray-900">Delivery Option</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { v: 'STANDARD', label: 'Standard', desc: cart.totals.subtotal >= 500 ? 'FREE' : '₹40', time: '4-6 days' },
                { v: 'EXPRESS', label: 'Express', desc: '₹80', time: '1-2 days' },
              ].map((d) => (
                <label key={d.v} className={`cursor-pointer rounded-lg border p-3 text-sm ${delivery === d.v ? 'border-primary-600 bg-primary-50' : 'border-gray-200'}`}>
                  <div className="flex items-center gap-2">
                    <input type="radio" name="delivery" checked={delivery === d.v} onChange={() => setDelivery(d.v as 'STANDARD' | 'EXPRESS')} />
                    <span className="font-medium">{d.label}</span>
                    <span className="ml-auto text-gray-500">{d.desc}</span>
                  </div>
                  <p className="mt-1 text-gray-500">{d.time}</p>
                </label>
              ))}
            </div>
          </div>

          {/* Payment */}
          <div className="card p-5">
            <h2 className="mb-3 font-semibold text-gray-900">Payment Method</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {PAYMENTS.map((p) => (
                <label key={p.value} className={`cursor-pointer rounded-lg border p-3 text-sm ${payment === p.value ? 'border-primary-600 bg-primary-50' : 'border-gray-200'}`}>
                  <div className="flex items-center gap-2">
                    <input type="radio" name="payment" checked={payment === p.value} onChange={() => setPayment(p.value)} />
                    <span className="font-medium">{p.label}</span>
                  </div>
                  <p className="mt-1 text-gray-500">{p.desc}</p>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="lg:col-span-1">
          <div className="card sticky top-28 p-5">
            <h2 className="mb-3 font-semibold text-gray-900">Order Summary</h2>
            <div className="mb-3 max-h-64 space-y-2 overflow-auto">
              {cart.items.map((i) => (
                <div key={i.id} className="flex items-center gap-2 text-sm">
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-gray-50">
                    {i.image ? <Image src={i.image} alt="" fill sizes="40px" className="object-cover" /> : null}
                  </div>
                  <span className="line-clamp-1 flex-1 text-gray-700">{i.name}</span>
                  <span className="text-gray-500">×{i.quantity}</span>
                  <span className="w-16 text-right font-medium">{formatMoney(i.lineTotal)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-2 border-t border-gray-100 pt-3 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">Subtotal</span><span>{formatMoney(cart.totals.subtotal)}</span></div>
              {cart.totals.discountTotal > 0 && <div className="flex justify-between text-green-700"><span>Discount ({cart.coupon?.code})</span><span>− {formatMoney(cart.totals.discountTotal)}</span></div>}
              <div className="flex justify-between"><span className="text-gray-500">Delivery</span><span>{deliveryCharge === 0 ? 'FREE' : formatMoney(deliveryCharge)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Taxes</span><span>{formatMoney(cart.totals.taxTotal)}</span></div>
              <div className="flex justify-between border-t border-gray-100 pt-2 text-base font-semibold"><span>Total</span><span>{formatMoney(grandTotal)}</span></div>
            </div>
            {cart.coupon && (
              <p className="mt-2 text-xs text-green-700">Coupon {cart.coupon.code} applied</p>
            )}
            <button onClick={placeOrder} disabled={placing || uploading} className="btn-primary mt-4 w-full">
              {placing || uploading ? 'Placing order...' : 'Place Order'}
            </button>
            <p className="mt-2 flex items-center justify-center gap-1 text-center text-xs text-gray-400">
              <ShieldCheck className="h-3 w-3" /> Secure & encrypted
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Protected>
      <CheckoutInner />
    </Protected>
  );
}