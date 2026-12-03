'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useToast } from '@/context/ToastContext';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const requestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.forgotPassword(identifier);
      if ((res as { devCode?: string }).devCode) {
        setDevCode((res as { devCode: string }).devCode);
        setEmail(identifier.includes('@') ? identifier : '');
      }
      setStep('reset');
      toast('If the account exists, an OTP has been sent');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const targetEmail = email || identifier;
      await api.resetPassword({ email: targetEmail, code, newPassword });
      toast('Password reset. Please login.');
      router.push('/login');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12">
      <div className="card p-8">
        <h1 className="mb-1 text-2xl font-bold text-gray-900">Forgot Password</h1>
        <p className="mb-6 text-sm text-gray-500">We'll send an OTP to reset your password.</p>

        {step === 'request' ? (
          <form onSubmit={requestOtp} className="space-y-4">
            <div><label className="label">Email or Mobile</label><input className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required /></div>
            <button disabled={loading} className="btn-primary w-full">{loading ? 'Sending...' : 'Send OTP'}</button>
          </form>
        ) : (
          <form onSubmit={reset} className="space-y-4">
            {devCode && <p className="rounded bg-gray-50 p-2 text-xs text-gray-500">Dev OTP: <span className="font-mono font-semibold">{devCode}</span></p>}
            <div><label className="label">OTP</label><input className="input" value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} required /></div>
            <div><label className="label">New Password</label><input type="password" className="input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} required /></div>
            <button disabled={loading} className="btn-primary w-full">{loading ? 'Resetting...' : 'Reset Password'}</button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-gray-500">
          <Link href="/login" className="font-medium text-primary-800 hover:underline">Back to login</Link>
        </p>
      </div>
    </div>
  );
}