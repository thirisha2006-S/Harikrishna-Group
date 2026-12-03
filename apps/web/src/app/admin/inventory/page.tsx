'use client';

import { useEffect, useState } from 'react';
import { Boxes } from 'lucide-react';
import { PageHeader, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import type { Inventory, Product } from '@/lib/types';
import { useToast } from '@/context/ToastContext';

type InvRow = Inventory & { product: Product; productId: string };

export default function AdminInventoryPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<InvRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [qty, setQty] = useState('');

  const load = () => {
    setLoading(true);
    api.adminInventory().then((r) => setRows(r.data)).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const save = async (productId: string) => {
    try {
      await api.adminUpdateInventory(productId, { quantity: Number(qty) });
      toast('Inventory updated');
      setEditing(null);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>;

  return (
    <div>
      <PageHeader title="Inventory" subtitle="Monitor and adjust stock levels" />
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
            <tr>
              <th className="p-3">Product</th>
              <th className="p-3">SKU / ID</th>
              <th className="p-3">Stock</th>
              <th className="p-3">Low Stock At</th>
              <th className="p-3 text-right">Adjust</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-3 font-medium text-gray-900">{r.product.name}</td>
                <td className="p-3 text-xs text-gray-400">{r.product.slug}</td>
                <td className="p-3">
                  <span className={`badge ${r.quantity <= r.lowStockAt ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}`}>{r.quantity}</span>
                </td>
                <td className="p-3 text-gray-600">{r.lowStockAt}</td>
                <td className="p-3 text-right">
                  {editing === r.productId ? (
                    <div className="flex justify-end gap-1">
                      <input type="number" className="input w-20" value={qty} onChange={(e) => setQty(e.target.value)} />
                      <button onClick={() => save(r.productId)} className="btn-primary">Save</button>
                    </div>
                  ) : (
                    <button onClick={() => { setEditing(r.productId); setQty(String(r.quantity)); }} className="btn-outline">Edit</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}