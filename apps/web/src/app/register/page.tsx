'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

function RegisterInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register } = useAuth();
  const { toast } = useToast();
  const [role, setRole] = useState<'CUSTOMER' | 'SELLER'>('CUSTOMER');
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '', shopName: '' });
  const [loading, setLoading] = useState(false);
  const referralCode = searchParams.get('ref') ?? undefined;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await register({ ...form, role, ...(referralCode ? { referralCode } : {}), ...(role === 'SELLER' ? { shopName: form.shopName } : {}) });
      toast('Account created');
      if (role === 'SELLER') {
        router.push('/seller');
      } else {
        router.push('/');
      }
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12">
      <div className="card p-8">
        <div className="mb-6 text-center">
          <Image src="/icon-192.png" alt="Harikrishna Group" width={56} height={56} className="mx-auto h-14 w-14 rounded-2xl" priority />
          <h1 className="mt-3 text-2xl font-bold text-gray-900">Create account</h1>
          <p className="text-sm text-gray-500">Join Harikrishna Group</p>
        </div>

        <div className="mb-4 flex rounded-lg bg-gray-100 p-1 text-sm">
          <button onClick={() => setRole('CUSTOMER')} className={`flex-1 rounded-md py-1.5 ${role === 'CUSTOMER' ? 'bg-white shadow-sm' : ''}`}>Customer</button>
          <button onClick={() => setRole('SELLER')} className={`flex-1 rounded-md py-1.5 ${role === 'SELLER' ? 'bg-white shadow-sm' : ''}`}>Seller</button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">First Name</label><input className="input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required /></div>
            <div><label className="label">Last Name</label><input className="input" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required /></div>
          </div>
          <div><label className="label">Email</label><input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
          <div><label className="label">Mobile</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="9000000000" /></div>
          {role === 'SELLER' && (
            <div><label className="label">Shop Name</label><input className="input" value={form.shopName} onChange={(e) => setForm({ ...form, shopName: e.target.value })} required /></div>
          )}
          <div><label className="label">Password</label><input type="password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={8} required /></div>
          <button disabled={loading} className="btn-primary w-full">{loading ? 'Creating...' : 'Create Account'}</button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500">
          Already have an account? <Link href="/login" className="font-medium text-primary-800 hover:underline">Login</Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-20">Loading...</div>}>
      <RegisterInner />
    </Suspense>
  );
}