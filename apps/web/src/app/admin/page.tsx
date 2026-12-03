'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { IndianRupee, ShoppingBag, Users, Package, AlertTriangle, FileText, TrendingUp } from 'lucide-react';
import { StatCard, Spinner, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import type { DashboardData } from '@/lib/types';
import { formatMoney, ORDER_STATUS_LABELS, statusColor } from '@/lib/format';

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    api.adminDashboard().then((r) => setData(r.data)).catch(() => setData(null));
  }, []);

  if (!data) return <div className="flex justify-center py-20"><Spinner /></div>;

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Overview of your marketplace" />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Sales" value={formatMoney(data.totalSales)} icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard label="Total Orders" value={data.totalOrders} icon={<ShoppingBag className="h-5 w-5" />} />
        <StatCard label="Customers" value={data.totalCustomers} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Products" value={data.totalProducts} icon={<Package className="h-5 w-5" />} />
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label="Pending Orders" value={data.pendingOrders} icon={<ShoppingBag className="h-5 w-5" />} />
        <StatCard label="Pending Prescriptions" value={data.pendingPrescriptions} icon={<FileText className="h-5 w-5" />} />
        <StatCard label="Today's Sales" value={formatMoney(data.todaySales)} icon={<TrendingUp className="h-5 w-5" />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="mb-3 flex items-center gap-2 font-semibold text-gray-900"><AlertTriangle className="h-4 w-4 text-amber-500" /> Low Stock Alerts</h3>
          {data.lowStock.length === 0 ? (
            <p className="text-sm text-gray-500">All products are well stocked.</p>
          ) : (
            <div className="space-y-2">
              {data.lowStock.map((p) => (
                <div key={p.productId} className="flex items-center justify-between text-sm">
                  <span className="line-clamp-1 text-gray-700">{p.name}</span>
                  <span className="badge bg-amber-100 text-amber-800">{p.quantity} left</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <h3 className="mb-3 font-semibold text-gray-900">Recent Orders</h3>
          <div className="space-y-2">
            {data.recentOrders.map((o) => (
              <Link key={o.id} href={`/admin/orders`} className="flex items-center justify-between text-sm hover:bg-gray-50">
                <span className="font-medium text-primary-900">{o.orderNumber}</span>
                <span className={`badge ${statusColor(o.status)}`}>{ORDER_STATUS_LABELS[o.status]}</span>
                <span className="font-medium">{formatMoney(Number(o.grandTotal))}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}