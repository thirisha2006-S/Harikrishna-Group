'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { IndianRupee, Package, ShoppingBag, TrendingUp, Store } from 'lucide-react';
import { Protected } from '@/components/Protected';
import { StatCard, PageHeader, Spinner, EmptyState } from '@/components/ui';
import { api } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';

interface SellerData {
  shopName: string;
  isApproved: boolean;
  commissionPct: number;
  totalProducts: number;
  totalOrders: number;
  totalSales: number;
  commission: number;
  earnings: number;
  recentItems: { id: string; productName: string; quantity: number; lineTotal: number }[];
}

export default function SellerDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<SellerData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.sellerDashboard().then((r) => setData(r.data as unknown as SellerData)).catch(() => setData(null)).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>;

  if (!data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6">
        <EmptyState
          title="Seller account pending approval"
          description="Your seller account must be approved by an administrator before you can sell products."
          action={<Link href="/" className="btn-primary">Back to Store</Link>}
        />
      </div>
    );
  }

  if (!data.isApproved) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6">
        <EmptyState title="Awaiting approval" description="An administrator will review your seller application shortly." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader title={`${data.shopName} — Seller Dashboard`} subtitle={`Commission: ${data.commissionPct}%`} />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Sales" value={formatMoney(data.totalSales)} icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard label="Orders" value={data.totalOrders} icon={<ShoppingBag className="h-5 w-5" />} />
        <StatCard label="Products" value={data.totalProducts} icon={<Package className="h-5 w-5" />} />
        <StatCard label="Earnings" value={formatMoney(data.earnings)} icon={<TrendingUp className="h-5 w-5" />} />
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <div className="card p-5">
          <p className="text-xs uppercase text-gray-400">Commission Payable</p>
          <p className="text-xl font-bold text-gray-900">{formatMoney(data.commission)}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs uppercase text-gray-400">Net Earnings</p>
          <p className="text-xl font-bold text-green-700">{formatMoney(data.totalSales - data.commission)}</p>
        </div>
      </div>

      <div className="card p-5">
        <h3 className="mb-3 flex items-center gap-2 font-semibold text-gray-900"><Store className="h-4 w-4" /> Recent Sales</h3>
        {data.recentItems.length === 0 ? (
          <p className="text-sm text-gray-500">No sales yet.</p>
        ) : (
          <div className="space-y-2">
            {data.recentItems.map((it) => (
              <div key={it.id} className="flex items-center justify-between text-sm">
                <span className="line-clamp-1 text-gray-700">{it.productName} × {it.quantity}</span>
                <span className="font-medium">{formatMoney(Number(it.lineTotal))}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 flex gap-2">
        <Link href="/products" className="btn-primary">Browse Marketplace</Link>
        <Link href="/" className="btn-outline">View Storefront</Link>
      </div>
      {user?.sellerProfile && (
        <p className="mt-2 text-xs text-gray-400">Seller ID: {user.sellerProfile.id}</p>
      )}
    </div>
  );
}