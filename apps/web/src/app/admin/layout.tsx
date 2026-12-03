'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Package, ShoppingBag, FileText, Users, Boxes, Ticket, BarChart3, Store, ExternalLink } from 'lucide-react';
import { Protected } from '@/components/Protected';

const NAV = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/admin/products', label: 'Products', icon: Package },
  { href: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/admin/prescriptions', label: 'Prescriptions', icon: FileText },
  { href: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { href: '/admin/customers', label: 'Customers', icon: Users },
  { href: '/admin/coupons', label: 'Coupons', icon: Ticket },
  { href: '/admin/sellers', label: 'Sellers', icon: Store },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <Protected roles={['ADMIN']}>
      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6">
        <aside className="hidden w-56 shrink-0 lg:block">
          <div className="sticky top-28 space-y-1">
            <div className="mb-3 rounded-lg bg-primary-800 p-3 text-white">
              <p className="text-sm font-semibold">Admin Dashboard</p>
              <p className="text-xs text-white/70">Hare Krishna Group</p>
            </div>
            {NAV.map((n) => {
              const active = n.exact ? pathname === n.href : pathname.startsWith(n.href);
              const Icon = n.icon;
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${active ? 'bg-primary-100 font-medium text-primary-900' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                  <Icon className="h-4 w-4" /> {n.label}
                </Link>
              );
            })}
            <Link href="/" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-500 hover:bg-gray-50">
              <ExternalLink className="h-4 w-4" /> View Storefront
            </Link>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-4 flex gap-2 overflow-x-auto lg:hidden">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-lg border border-gray-200 px-3 py-1.5 text-sm">
                {n.label}
              </Link>
            ))}
          </div>
          {children}
        </div>
      </div>
    </Protected>
  );
}