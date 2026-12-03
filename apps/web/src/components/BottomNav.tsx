'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Search, ShoppingCart, Heart, User } from 'lucide-react';
import { useStore } from '@/context/StoreContext';

const ITEMS = [
  { href: '/', label: 'Home', icon: Home, exact: true },
  { href: '/products', label: 'Shop', icon: Search },
  { href: '/cart', label: 'Cart', icon: ShoppingCart, badge: 'cart' },
  { href: '/wishlist', label: 'Wishlist', icon: Heart, badge: 'wishlist' },
  { href: '/profile', label: 'Account', icon: User },
];

export function BottomNav() {
  const pathname = usePathname();
  const { cartCount, wishlist } = useStore();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-100 bg-white/95 backdrop-blur md:hidden">
      <div className="mx-auto flex max-w-md items-stretch justify-around">
        {ITEMS.map((it) => {
          const active = it.exact ? pathname === it.href : pathname.startsWith(it.href);
          const Icon = it.icon;
          const count = it.badge === 'cart' ? cartCount : it.badge === 'wishlist' ? wishlist.length : 0;
          return (
            <Link
              key={it.href}
              href={it.href}
              className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] ${active ? 'text-primary-800' : 'text-gray-500'}`}
            >
              <Icon className={`h-5 w-5 ${active ? 'fill-primary-100' : ''}`} />
              {count > 0 && (
                <span className="absolute right-1/4 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-800 px-1 text-[9px] text-white">
                  {count}
                </span>
              )}
              {it.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}