'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Download, RotateCcw, XCircle, Upload, CheckCircle2 } from 'lucide-react';
import { Protected } from '@/components/Protected';
import { PageHeader, Spinner } from '@/components/ui';
import { api, downloadInvoice } from '@/lib/api';
import type { Order } from '@/lib/types';
import { formatMoney, ORDER_STATUS_LABELS, statusColor } from '@/lib/format';
import { useToast } from '@/context/ToastContext';

const TIMELINE = ['ORDER_PLACED', 'PAYMENT_CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'];

function OrderDetailInner() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const id = params.id as string;
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [rxFile, setRxFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    api.order(id).then((r) => setOrder(r.data)).catch(() => setOrder(null)).finally(() => setLoading(false));
  };
  useEffect(load, [id]);

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>;
  if (!order) {
    return <div className="mx-auto max-w-3xl px-4 py-20 text-center"><h1 className="text-xl font-semibold">Order not found</h1><Link href="/orders" className="btn-primary mt-4">My Orders</Link></div>;
  }

  const isPrescriptionPending = order.status === 'PRESCRIPTION_VERIFICATION_PENDING';
  const canCancel = ['ORDER_PLACED', 'PAYMENT_CONFIRMED', 'PROCESSING', 'PRESCRIPTION_VERIFICATION_PENDING'].includes(order.status);

  const onCancel = async () => {
    setBusy(true);
    try {
      await api.cancelOrder(id);
      toast('Order cancelled');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const onReorder = async () => {
    setBusy(true);
    try {
      await api.reorder(id);
      toast('Items added to cart');
      router.push('/cart');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const onReturn = async () => {
    const reason = prompt('Please enter the reason for return:');
    if (!reason) return;
    setBusy(true);
    try {
      await api.returnOrder(id, { reason, images: [] });
      toast('Return requested');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const onUploadRx = async () => {
    if (!rxFile) return;
    setBusy(true);
    try {
      const up = await api.upload(rxFile);
      await api.uploadPrescription(id, up.data.url);
      toast('Prescription uploaded for verification');
      setRxFile(null);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const currentStep = TIMELINE.indexOf(order.status);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <PageHeader
        title={order.orderNumber}
        subtitle={`Placed on ${new Date(order.createdAt).toLocaleString('en-IN')}`}
        action={<span className={`badge ${statusColor(order.status)}`}>{ORDER_STATUS_LABELS[order.status] ?? order.status}</span>}
      />

      {order.status !== 'CANCELLED' && order.status !== 'REFUND_INITIATED' && (
        <div className="card mb-5 p-5">
          <div className="flex items-center justify-between">
            {TIMELINE.map((step, i) => {
              const done = currentStep >= i || order.status === 'DELIVERED';
              return (
                <div key={step} className="flex flex-1 flex-col items-center">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-full ${done ? 'bg-primary-800 text-white' : 'bg-gray-200 text-gray-500'}`}>
                    {done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                  </div>
                  <span className={`mt-1 hidden text-center text-[10px] sm:block ${done ? 'text-primary-900' : 'text-gray-400'}`}>
                    {ORDER_STATUS_LABELS[step]?.replace('Out for Delivery', 'Out for\nDelivery')}
                  </span>
                </div>
              );
            })}
          </div>
          {isPrescriptionPending && (
            <p className="mt-3 rounded bg-amber-50 p-2 text-center text-sm text-amber-800">Prescription verification pending — fulfilment is on hold until approved.</p>
          )}
        </div>
      )}

      {isPrescriptionPending && (
        <div className="card mb-5 border-amber-200 bg-amber-50 p-5">
          <h3 className="mb-2 flex items-center gap-2 font-semibold text-amber-900"><Upload className="h-4 w-4" /> Upload Prescription</h3>
          <p className="mb-3 text-sm text-amber-800">Upload a valid prescription so our team can verify and process your order.</p>
          <div className="flex items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-amber-400 bg-white px-3 py-2 text-sm">
              <Upload className="h-4 w-4" /> {rxFile ? rxFile.name : 'Choose file'}
              <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => setRxFile(e.target.files?.[0] ?? null)} />
            </label>
            <button onClick={onUploadRx} disabled={busy || !rxFile} className="btn-primary">Upload</button>
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <div className="card p-5">
            <h3 className="mb-3 font-semibold text-gray-900">Items</h3>
            <div className="space-y-3">
              {order.items.map((it) => (
                <div key={it.id} className="flex items-center justify-between border-b border-gray-100 pb-3 text-sm last:border-0">
                  <div>
                    <p className="font-medium text-gray-900">{it.productName}</p>
                    {it.brandName && <p className="text-xs text-gray-400">{it.brandName}</p>}
                    <p className="text-xs text-gray-500">{formatMoney(Number(it.unitPrice))} × {it.quantity}</p>
                  </div>
                  <span className="font-semibold">{formatMoney(Number(it.lineTotal))}</span>
                </div>
              ))}
            </div>
          </div>

          {order.shipment && order.shipment.trackingNumber && (
            <div className="card p-5">
              <h3 className="mb-2 font-semibold text-gray-900">Shipment</h3>
              <p className="text-sm text-gray-600">{order.shipment.carrier} · Tracking: {order.shipment.trackingNumber}</p>
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div className="card p-5">
            <h3 className="mb-3 font-semibold text-gray-900">Summary</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">Subtotal</span><span>{formatMoney(Number(order.subtotal))}</span></div>
              {Number(order.discountTotal) > 0 && <div className="flex justify-between text-green-700"><span>Discount</span><span>− {formatMoney(Number(order.discountTotal))}</span></div>}
              <div className="flex justify-between"><span className="text-gray-500">Delivery</span><span>{Number(order.deliveryCharge) === 0 ? 'FREE' : formatMoney(Number(order.deliveryCharge))}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Taxes</span><span>{formatMoney(Number(order.taxTotal))}</span></div>
              <div className="flex justify-between border-t border-gray-100 pt-2 text-base font-semibold"><span>Total</span><span>{formatMoney(Number(order.grandTotal))}</span></div>
            </div>
            <button onClick={() => downloadInvoice(id)} className="btn-outline mt-4 w-full"><Download className="h-4 w-4" /> Download Invoice</button>
          </div>

          <div className="card flex flex-col gap-2 p-5">
            <button onClick={onReorder} disabled={busy} className="btn-secondary w-full"><RotateCcw className="h-4 w-4" /> Reorder</button>
            {canCancel && <button onClick={onCancel} disabled={busy} className="btn-danger w-full"><XCircle className="h-4 w-4" /> Cancel Order</button>}
            {order.status === 'DELIVERED' && <button onClick={onReturn} disabled={busy} className="btn-outline w-full">Request Return / Refund</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OrderDetailPage() {
  return (
    <Protected>
      <OrderDetailInner />
    </Protected>
  );
}