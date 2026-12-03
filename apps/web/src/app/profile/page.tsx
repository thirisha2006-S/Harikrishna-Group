'use client';

import { useEffect, useState } from 'react';
import { MapPin, Plus, Trash2, Save } from 'lucide-react';
import { Protected } from '@/components/Protected';
import { PageHeader, Spinner } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api } from '@/lib/api';
import type { Address } from '@/lib/types';

function ProfileInner() {
  const { user, refreshUser, logout } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState<'profile' | 'addresses'>('profile');
  const [form, setForm] = useState({ firstName: '', lastName: '', gender: '', phone: '' });
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [saving, setSaving] = useState(false);
  const [showAddr, setShowAddr] = useState(false);
  const [addrForm, setAddrForm] = useState({ label: 'Home', fullName: '', phone: '', line1: '', city: '', state: '', postalCode: '' });

  useEffect(() => {
    if (user?.customerProfile) {
      setForm({
        firstName: user.customerProfile.firstName,
        lastName: user.customerProfile.lastName,
        gender: user.customerProfile.gender ?? '',
        phone: user.phone ?? '',
      });
    }
    api.addresses().then((r) => setAddresses(r.data)).catch(() => {});
  }, [user]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateProfile(form);
      await refreshUser();
      toast('Profile updated');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const addAddress = async () => {
    try {
      await api.createAddress({ ...addrForm, country: 'India', isDefault: addresses.length === 0 });
      const r = await api.addresses();
      setAddresses(r.data);
      setShowAddr(false);
      setAddrForm({ label: 'Home', fullName: '', phone: '', line1: '', city: '', state: '', postalCode: '' });
      toast('Address added');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const deleteAddress = async (id: string) => {
    try {
      await api.deleteAddress(id);
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      toast('Address removed', 'info');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <PageHeader
        title="My Account"
        subtitle={user?.email}
        action={<button onClick={logout} className="btn-outline">Logout</button>}
      />

      <div className="mb-5 flex gap-2">
        <button onClick={() => setTab('profile')} className={`btn ${tab === 'profile' ? 'btn-primary' : 'btn-outline'}`}>Profile</button>
        <button onClick={() => setTab('addresses')} className={`btn ${tab === 'addresses' ? 'btn-primary' : 'btn-outline'}`}>Saved Addresses</button>
      </div>

      {tab === 'profile' && (
        <form onSubmit={saveProfile} className="card max-w-lg space-y-4 p-6">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">First Name</label><input className="input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required /></div>
            <div><label className="label">Last Name</label><input className="input" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required /></div>
          </div>
          <div><label className="label">Email</label><input className="input" value={user?.email ?? ''} disabled /></div>
          <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label className="label">Gender</label>
            <select className="input" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
              <option value="">Prefer not to say</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="flex gap-2 text-xs">
            <span className={`badge ${user?.emailVerified ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>Email {user?.emailVerified ? 'verified' : 'unverified'}</span>
            <span className={`badge ${user?.phoneVerified ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>Phone {user?.phoneVerified ? 'verified' : 'unverified'}</span>
          </div>
          <button disabled={saving} className="btn-primary"><Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Changes'}</button>
        </form>
      )}

      {tab === 'addresses' && (
        <div className="space-y-3">
          <button onClick={() => setShowAddr((v) => !v)} className="btn-primary"><Plus className="h-4 w-4" /> Add New Address</button>

          {showAddr && (
            <div className="card grid gap-2 p-5 sm:grid-cols-2">
              <input className="input" placeholder="Label (Home/Work)" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} />
              <input className="input" placeholder="Full name" value={addrForm.fullName} onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })} />
              <input className="input" placeholder="Phone" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} />
              <input className="input sm:col-span-2" placeholder="Address line 1" value={addrForm.line1} onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })} />
              <input className="input" placeholder="City" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} />
              <input className="input" placeholder="State" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} />
              <input className="input" placeholder="Postal code" value={addrForm.postalCode} onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })} />
              <button onClick={addAddress} className="btn-primary sm:col-span-2">Save Address</button>
            </div>
          )}

          {addresses.map((a) => (
            <div key={a.id} className="card flex items-start gap-3 p-5">
              <MapPin className="mt-0.5 h-5 w-5 text-primary-700" />
              <div className="flex-1">
                <p className="font-medium text-gray-900">{a.label} {a.isDefault && <span className="badge bg-primary-100 text-primary-900">Default</span>}</p>
                <p className="text-sm text-gray-700">{a.fullName} · {a.phone}</p>
                <p className="text-sm text-gray-500">{a.line1}, {a.city}, {a.state} - {a.postalCode}</p>
              </div>
              <button onClick={() => deleteAddress(a.id)} className="text-gray-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          {addresses.length === 0 && <p className="text-sm text-gray-500">No saved addresses yet.</p>}
        </div>
      )}
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Protected>
      <ProfileInner />
    </Protected>
  );
}