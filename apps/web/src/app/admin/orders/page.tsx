'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PageHeader, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';
import { formatMoney, ORDER_STATUS_LABELS, statusColor } from '@/lib/format';
import { useToast } from '@/context/ToastContext';

const STATUSES = Object.keys(ORDER_STATUS_LABELS);

export default function AdminOrdersPage() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const load = () => {
    setLoading(true);
    const params: Record<string, string> = {};
    if (status) params.status = status;
    if (search) params.search = search;
    api.adminOrders(params).then((r) => setOrders(r.data)).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(load, [status]);

  const updateStatus = async (id: string, newStatus: string) => {
    try {
      await api.adminUpdateOrderStatus(id, newStatus);
      toast('Status updated');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>;

  return (
    <div>
      <PageHeader title="Orders" subtitle={`${orders.length} orders`} />
      <div className="card mb-4 flex flex-wrap gap-2 p-3">
        <input className="input max-w-xs" placeholder="Search order / email" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} />
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>)}
        </select>
        <button onClick={load} className="btn-primary">Search</button>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
            <tr>
              <th className="p-3">Order</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Total</th>
              <th className="p-3">Status</th>
              <th className="p-3">Update Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-t">
                <td className="p-3">
                  <Link href={`/orders/${o.id}`} className="font-medium text-primary-900 hover:underline">{o.orderNumber}</Link>
                  <p className="text-xs text-gray-400">{new Date(o.createdAt).toLocaleDateString('en-IN')}</p>
                </td>
                <td className="p-3 text-gray-600">{o.user?.email ?? '—'}</td>
                <td className="p-3 font-medium">{formatMoney(Number(o.grandTotal))}</td>
                <td className="p-3"><span className={`badge ${statusColor(o.status)}`}>{ORDER_STATUS_LABELS[o.status]}</span></td>
                <td className="p-3">
                  <select className="input w-auto" value={o.status} onChange={(e) => updateStatus(o.id, e.target.value)}>
                    {STATUSES.map((s) => <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}