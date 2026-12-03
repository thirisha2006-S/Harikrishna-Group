'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { PageHeader, Spinner } from '@/components/ui';
import { api, downloadReport } from '@/lib/api';
import { formatMoney } from '@/lib/format';

interface Report {
  totalSales: number;
  totalOrders: number;
  topProducts: { name: string; qty: number; revenue: number }[];
}

const EXPORTS = [
  { type: 'orders', label: 'Orders Report' },
  { type: 'products', label: 'Product Performance' },
  { type: 'inventory', label: 'Inventory Report' },
  { type: 'customers', label: 'Customer Report' },
];

export default function AdminReportsPage() {
  const [period, setPeriod] = useState('monthly');
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.adminSalesReport(period).then((r) => setReport(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, [period]);

  if (loading || !report) return <div className="flex justify-center py-20"><Spinner /></div>;

  const maxRevenue = Math.max(...report.topProducts.map((p) => p.revenue), 1);

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        action={
          <select className="input w-auto" value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="daily">Daily</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
            <option value="all">All Time</option>
          </select>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <div className="card p-5">
          <p className="text-xs uppercase text-gray-400">Total Sales ({period})</p>
          <p className="text-2xl font-bold text-gray-900">{formatMoney(report.totalSales)}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs uppercase text-gray-400">Total Orders ({period})</p>
          <p className="text-2xl font-bold text-gray-900">{report.totalOrders}</p>
        </div>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="mb-3 font-semibold text-gray-900">Top Products by Revenue</h3>
          {report.topProducts.length === 0 ? (
            <p className="text-sm text-gray-500">No sales in this period.</p>
          ) : (
            <div className="space-y-3">
              {report.topProducts.map((p) => (
                <div key={p.name}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="line-clamp-1 text-gray-700">{p.name}</span>
                    <span className="font-medium">{formatMoney(p.revenue)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-100">
                    <div className="h-2 rounded-full bg-primary-700" style={{ width: `${(p.revenue / maxRevenue) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <h3 className="mb-3 font-semibold text-gray-900">Export Reports (CSV)</h3>
          <div className="space-y-2">
            {EXPORTS.map((e) => (
              <button key={e.type} onClick={() => downloadReport(e.type)} className="btn-outline w-full justify-start">
                <Download className="h-4 w-4" /> {e.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-gray-400">PDF invoices are available per order from the Orders page.</p>
        </div>
      </div>
    </div>
  );
}