'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Stethoscope } from 'lucide-react';

export function DoctorFab() {
  const pathname = usePathname();
  if (pathname?.startsWith('/doctor-chat')) return null;
  return (
    <Link
      href="/doctor-chat"
      className="fixed bottom-20 right-4 z-40 flex items-center gap-2 rounded-full bg-primary-700 px-4 py-3 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-primary-800 md:bottom-6"
      aria-label="Chat with poultry doctor"
    >
      <Stethoscope className="h-5 w-5" />
      <span className="hidden sm:inline">Ask a Doctor</span>
    </Link>
  );
}