'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api, tokenStore } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const { login, refreshUser } = useAuth();
  const { toast } = useToast();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [devCode, setDevCode] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(identifier, password);
      toast('Welcome back');
      router.push(user.role === 'ADMIN' ? '/admin' : user.role === 'SELLER' ? '/seller' : '/');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const sendOtp = async () => {
    setLoading(true);
    try {
      const res = await api.requestOtp({ phone: identifier, purpose: 'LOGIN' });
      setOtpSent(true);
      if ((res as { devCode?: string }).devCode) setDevCode((res as { devCode: string }).devCode);
      toast('OTP sent');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.verifyOtp({ phone: identifier, code: otp, purpose: 'LOGIN' });
      const data = (res as { data?: { accessToken: string; refreshToken: string } }).data;
      if (!data) throw new Error('No session returned');
      tokenStore.set(data.accessToken, data.refreshToken);
      await refreshUser();
      toast('Logged in');
      router.push('/');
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
          <Image src="/icon-192.png" alt="Hare Krishna Group" width={56} height={56} className="mx-auto h-14 w-14 rounded-2xl" priority />
          <h1 className="mt-3 text-2xl font-bold text-gray-900">Welcome back</h1>
          <p className="text-sm text-gray-500">Login to Hare Krishna Group</p>
        </div>

        <div className="mb-4 flex rounded-lg bg-gray-100 p-1 text-sm">
          <button onClick={() => setMode('password')} className={`flex-1 rounded-md py-1.5 ${mode === 'password' ? 'bg-white shadow-sm' : ''}`}>Password</button>
          <button onClick={() => setMode('otp')} className={`flex-1 rounded-md py-1.5 ${mode === 'otp' ? 'bg-white shadow-sm' : ''}`}>Mobile OTP</button>
        </div>

        {mode === 'password' ? (
          <form onSubmit={submit} className="space-y-4">
            <div><label className="label">Email or Mobile</label><input className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="customer@hkg.in" required /></div>
            <div><label className="label">Password</label><input type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
            <div className="text-right"><Link href="/forgot-password" className="text-sm text-primary-800 hover:underline">Forgot password?</Link></div>
            <button disabled={loading} className="btn-primary w-full">{loading ? 'Logging in...' : 'Login'}</button>
          </form>
        ) : !otpSent ? (
          <div className="space-y-4">
            <div><label className="label">Mobile Number</label><input className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="9000000002" /></div>
            <button onClick={sendOtp} disabled={loading} className="btn-primary w-full">{loading ? 'Sending...' : 'Send OTP'}</button>
          </div>
        ) : (
          <form onSubmit={verifyOtp} className="space-y-4">
            <div><label className="label">Enter OTP</label><input className="input" value={otp} onChange={(e) => setOtp(e.target.value)} maxLength={6} placeholder="• • • • • •" /></div>
            {devCode && <p className="rounded bg-gray-50 p-2 text-xs text-gray-500">Dev OTP: <span className="font-mono font-semibold">{devCode}</span></p>}
            <button disabled={loading} className="btn-primary w-full">{loading ? 'Verifying...' : 'Verify OTP'}</button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-gray-500">
          New here? <Link href="/register" className="font-medium text-primary-800 hover:underline">Create an account</Link>
        </p>
      </div>
    </div>
  );
}