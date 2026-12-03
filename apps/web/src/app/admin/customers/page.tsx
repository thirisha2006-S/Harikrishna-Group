'use client';

import { useEffect, useState } from 'react';
import { Ban, UserCheck } from 'lucide-react';
import { PageHeader, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import type { User } from '@/lib/types';
import { useToast } from '@/context/ToastContext';

export default function AdminCustomersPage() {
  const { toast } = useToast();
  const [customers, setCustomers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.adminCustomers().then((r) => setCustomers(r.data)).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const toggleBlock = async (u: User) => {
    try {
      await api.adminBlockCustomer(u.id, !u.isBlocked);
      toast(u.isBlocked ? 'Customer unblocked' : 'Customer blocked');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>;

  return (
    <div>
      <PageHeader title="Customers" subtitle={`${customers.length} registered customers`} />
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id} className="border-t">
                <td className="p-3 font-medium text-gray-900">{c.customerProfile ? `${c.customerProfile.firstName} ${c.customerProfile.lastName}` : '—'}</td>
                <td className="p-3 text-gray-600">{c.email}</td>
                <td className="p-3 text-gray-600">{c.phone ?? '—'}</td>
                <td className="p-3"><span className={`badge ${c.isBlocked ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-800'}`}>{c.isBlocked ? 'Blocked' : 'Active'}</span></td>
                <td className="p-3 text-right">
                  <button onClick={() => toggleBlock(c)} className={`btn ${c.isBlocked ? 'btn-secondary' : 'btn-outline'}`}>
                    {c.isBlocked ? <><UserCheck className="h-4 w-4" /> Unblock</> : <><Ban className="h-4 w-4" /> Block</>}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}