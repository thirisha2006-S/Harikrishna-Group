'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Package, Download } from 'lucide-react';
import { Protected } from '@/components/Protected';
import { EmptyState, PageHeader, Spinner } from '@/components/ui';
import { api, downloadInvoice } from '@/lib/api';
import type { Order } from '@/lib/types';
import { formatMoney, ORDER_STATUS_LABELS, statusColor } from '@/lib/format';
import { useToast } from '@/context/ToastContext';

function OrdersInner() {
  const params = useSearchParams();
  const { toast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const placed = params.get('placed');

  useEffect(() => {
    api.orders().then((r) => setOrders(r.data)).catch(() => {}).finally(() => setLoading(false));
    if (placed) toast('Order placed successfully');
  }, [placed, toast]);

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <PageHeader title="My Orders" subtitle={`${orders.length} order(s)`} />
      {orders.length === 0 ? (
        <EmptyState title="No orders yet" description="Your orders will appear here after checkout." action={<Link href="/products" className="btn-primary">Start Shopping</Link>} />
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <div key={o.id} className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                <div>
                  <Link href={`/orders/${o.id}`} className="font-semibold text-primary-900 hover:underline">{o.orderNumber}</Link>
                  <p className="text-xs text-gray-400">{new Date(o.createdAt).toLocaleString('en-IN')}</p>
                </div>
                <span className={`badge ${statusColor(o.status)}`}>{ORDER_STATUS_LABELS[o.status] ?? o.status}</span>
              </div>
              <div className="mt-3 space-y-2">
                {o.items.map((it) => (
                  <div key={it.id} className="flex items-center justify-between text-sm">
                    <span className="line-clamp-1 flex-1 text-gray-700">{it.productName} <span className="text-gray-400">× {it.quantity}</span></span>
                    <span className="ml-2 font-medium">{formatMoney(Number(it.lineTotal))}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3">
                <span className="text-sm text-gray-500">Total: <span className="font-semibold text-gray-900">{formatMoney(Number(o.grandTotal))}</span></span>
                <div className="flex gap-2">
                  <button onClick={() => downloadInvoice(o.id)} className="btn-outline"><Download className="h-4 w-4" /> Invoice</button>
                  <Link href={`/orders/${o.id}`} className="btn-primary">View Details</Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Protected>
      <Suspense fallback={<div className="flex justify-center py-20"><Spinner /></div>}>
        <OrdersInner />
      </Suspense>
    </Protected>
  );
}