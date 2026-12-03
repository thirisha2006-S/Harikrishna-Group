'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, FileText } from 'lucide-react';
import { PageHeader, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useToast } from '@/context/ToastContext';

interface RxRecord {
  id: string;
  documentUrl: string;
  status: string;
  uploadedAt: string;
  order?: { orderNumber: string; user?: { email: string } };
}

export default function AdminPrescriptionsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<RxRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('PENDING');

  const load = () => {
    setLoading(true);
    api.adminPrescriptions(filter || undefined).then((r) => setItems(r.data as unknown as RxRecord[])).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(load, [filter]);

  const decide = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    const professionalId = decision === 'APPROVED' ? prompt('Enter verifying professional ID / registration (optional):') ?? '' : '';
    const notes = prompt('Notes (optional):') ?? '';
    try {
      await api.verifyPrescription(id, { decision, professionalId, notes });
      toast(`Prescription ${decision.toLowerCase()}`);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>;

  return (
    <div>
      <PageHeader title="Prescription Verification" subtitle="Verify uploaded prescriptions before fulfilment" />
      <div className="card mb-4 flex gap-2 p-3">
        {['PENDING', 'APPROVED', 'REJECTED', ''].map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`btn ${filter === f ? 'btn-primary' : 'btn-outline'}`}>
            {f || 'All'}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="card p-10 text-center text-gray-500"><FileText className="mx-auto mb-2 h-8 w-8" /> No prescriptions in this view.</div>
      ) : (
        <div className="space-y-3">
          {items.map((rx) => (
            <div key={rx.id} className="card flex flex-wrap items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-amber-50"><FileText className="h-6 w-6 text-amber-600" /></div>
              <div className="flex-1">
                <p className="font-medium text-gray-900">{rx.order?.orderNumber ?? 'Order'}</p>
                <p className="text-sm text-gray-500">{rx.order?.user?.email}</p>
                <p className="text-xs text-gray-400">Uploaded {new Date(rx.uploadedAt).toLocaleString('en-IN')}</p>
              </div>
              <a href={rx.documentUrl} target="_blank" rel="noreferrer" className="btn-outline">View Document</a>
              <span className={`badge ${rx.status === 'APPROVED' ? 'bg-green-100 text-green-800' : rx.status === 'REJECTED' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>{rx.status}</span>
              {rx.status === 'PENDING' && (
                <div className="flex gap-2">
                  <button onClick={() => decide(rx.id, 'APPROVED')} className="btn-primary"><CheckCircle2 className="h-4 w-4" /> Approve</button>
                  <button onClick={() => decide(rx.id, 'REJECTED')} className="btn-danger"><XCircle className="h-4 w-4" /> Reject</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}