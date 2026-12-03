'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { PageHeader, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useToast } from '@/context/ToastContext';

interface Coupon {
  id: string;
  code: string;
  type: string;
  value: number;
  minOrderValue: number;
  usageLimit: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
}

const EMPTY = { code: '', type: 'PERCENTAGE', value: '', minOrderValue: '0', usageLimit: '', expiresAt: '' };

export default function AdminCouponsPage() {
  const { toast } = useToast();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    api.adminCoupons().then((r) => setCoupons(r.data as unknown as Coupon[])).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.adminCreateCoupon({
        code: form.code,
        type: form.type,
        value: Number(form.value),
        minOrderValue: Number(form.minOrderValue),
        usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
        expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
        isActive: true,
      });
      toast('Coupon created');
      setForm(EMPTY);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c: Coupon) => {
    if (!confirm(`Delete coupon ${c.code}?`)) return;
    try {
      await api.adminDeleteCoupon(c.id);
      toast('Coupon deleted', 'info');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>;

  return (
    <div>
      <PageHeader title="Offers & Coupons" subtitle="Create discount coupons" />

      <form onSubmit={create} className="card mb-6 grid gap-3 p-5 sm:grid-cols-3 lg:grid-cols-6">
        <div><label className="label">Code</label><input className="input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required /></div>
        <div><label className="label">Type</label><select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="PERCENTAGE">Percentage</option><option value="FIXED">Fixed</option></select></div>
        <div><label className="label">Value</label><input type="number" className="input" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} required /></div>
        <div><label className="label">Min Order (₹)</label><input type="number" className="input" value={form.minOrderValue} onChange={(e) => setForm({ ...form, minOrderValue: e.target.value })} /></div>
        <div><label className="label">Usage Limit</label><input type="number" className="input" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} /></div>
        <div><label className="label">Expires</label><input type="date" className="input" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} /></div>
        <button disabled={saving} className="btn-primary sm:col-span-3 lg:col-span-6"><Plus className="h-4 w-4" /> {saving ? 'Creating...' : 'Create Coupon'}</button>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
            <tr><th className="p-3">Code</th><th className="p-3">Type</th><th className="p-3">Value</th><th className="p-3">Min Order</th><th className="p-3">Used</th><th className="p-3">Expires</th><th className="p-3">Status</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {coupons.map((c) => (
              <tr key={c.id} className="border-t">
                <td className="p-3 font-mono font-medium text-primary-900">{c.code}</td>
                <td className="p-3">{c.type}</td>
                <td className="p-3">{c.value}{c.type === 'PERCENTAGE' ? '%' : '₹'}</td>
                <td className="p-3">{Number(c.minOrderValue)}</td>
                <td className="p-3">{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
                <td className="p-3 text-gray-500">{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString('en-IN') : '—'}</td>
                <td className="p-3"><span className={`badge ${c.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>{c.isActive ? 'Active' : 'Inactive'}</span></td>
                <td className="p-3 text-right"><button onClick={() => remove(c)} className="rounded p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}