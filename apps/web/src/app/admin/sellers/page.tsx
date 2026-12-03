'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { PageHeader, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useToast } from '@/context/ToastContext';

interface Seller {
  id: string;
  shopName: string;
  gstin?: string;
  isApproved: boolean;
  commissionPct: number;
  user?: { email: string };
}

export default function AdminSellersPage() {
  const { toast } = useToast();
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.adminSellers().then((r) => setSellers(r.data as unknown as Seller[])).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const decide = async (s: Seller, approved: boolean) => {
    try {
      await api.adminApproveSeller(s.id, approved);
      toast(approved ? 'Seller approved' : 'Seller rejected');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>;

  return (
    <div>
      <PageHeader title="Sellers" subtitle="Approve sellers before they can list products" />
      <div className="space-y-3">
        {sellers.map((s) => (
          <div key={s.id} className="card flex flex-wrap items-center gap-4 p-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-50 text-xl">🏪</div>
            <div className="flex-1">
              <p className="font-medium text-gray-900">{s.shopName}</p>
              <p className="text-sm text-gray-500">{s.user?.email}</p>
              {s.gstin && <p className="text-xs text-gray-400">GSTIN: {s.gstin}</p>}
            </div>
            <span className={`badge ${s.isApproved ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>{s.isApproved ? 'Approved' : 'Pending'}</span>
            {!s.isApproved && (
              <div className="flex gap-2">
                <button onClick={() => decide(s, true)} className="btn-primary"><CheckCircle2 className="h-4 w-4" /> Approve</button>
                <button onClick={() => decide(s, false)} className="btn-danger"><XCircle className="h-4 w-4" /> Reject</button>
              </div>
            )}
          </div>
        ))}
        {sellers.length === 0 && <p className="text-sm text-gray-500">No sellers registered yet.</p>}
      </div>
    </div>
  );
}