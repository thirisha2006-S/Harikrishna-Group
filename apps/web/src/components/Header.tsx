'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Heart, ShoppingCart, User as UserIcon, Menu, X, LogOut, LayoutDashboard, Bell } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStore } from '@/context/StoreContext';
import { useLanguage, type Lang } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import type { Category } from '@/lib/types';
import { SearchBar } from './SearchBar';

export function Header() {
  const { user, logout } = useAuth();
  const { cartCount, wishlist } = useStore();
  const { lang, setLang, t } = useLanguage();
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    api.categories().then((r) => setCategories(r.data)).catch(() => setCategories([]));
  }, []);

  const onLogout = () => {
    logout();
    setAccountOpen(false);
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-gray-100 bg-white">
      <div className="mx-auto max-w-7xl px-4">
        <div className="flex items-center gap-3 py-3">
          <button className="md:hidden" onClick={() => setMobileOpen((v) => !v)} aria-label="Menu">
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>

          <Link href="/" className="flex items-center gap-2">
            <Image src="/icon-192.png" alt="Harikrishna Group" width={40} height={40} className="h-9 w-9 rounded-lg" priority />
            <span className="hidden text-lg font-bold leading-tight text-primary-900 sm:block">
              Harikrishna Group
              <span className="block text-[10px] font-medium uppercase tracking-wide text-primary-600">Poultry & Hen Care</span>
            </span>
          </Link>

          <div className="hidden flex-1 md:block">
            <SearchBar />
          </div>

          <div className="ml-auto flex items-center gap-1">
            <Link href="/wishlist" className="relative rounded-lg p-2 hover:bg-gray-50" aria-label="Wishlist">
              <Heart className="h-5 w-5 text-gray-700" />
              {wishlist.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-800 px-1 text-[10px] text-white">
                  {wishlist.length}
                </span>
              )}
            </Link>
            <Link href="/cart" className="relative rounded-lg p-2 hover:bg-gray-50" aria-label="Cart">
              <ShoppingCart className="h-5 w-5 text-gray-700" />
              {cartCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-800 px-1 text-[10px] text-white">
                  {cartCount}
                </span>
              )}
            </Link>
            <Link href="/notifications" className="hidden rounded-lg p-2 hover:bg-gray-50 sm:block" aria-label="Notifications">
              <Bell className="h-5 w-5 text-gray-700" />
            </Link>

            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
              className="rounded-lg border border-gray-200 bg-white px-1.5 py-1 text-xs text-gray-700"
              aria-label="Language"
            >
              <option value="en">EN</option>
              <option value="te">తెలుగు</option>
              <option value="hi">हिंदी</option>
            </select>

            {user ? (
              <div className="relative">
                <button
                  onClick={() => setAccountOpen((v) => !v)}
                  className="flex items-center gap-1 rounded-lg p-2 hover:bg-gray-50"
                >
                  <UserIcon className="h-5 w-5 text-gray-700" />
                  <span className="hidden text-sm font-medium sm:block">
                    {user.customerProfile?.firstName ?? (user.role === 'ADMIN' ? 'Admin' : user.role === 'SELLER' ? 'Seller' : 'Account')}
                  </span>
                </button>
                {accountOpen && (
                  <div className="absolute right-0 mt-1 w-48 rounded-lg border border-gray-100 bg-white py-1 shadow-lg">
                    <Link href="/profile" className="block px-4 py-2 text-sm hover:bg-gray-50" onClick={() => setAccountOpen(false)}>
                      My Profile
                    </Link>
                    <Link href="/orders" className="block px-4 py-2 text-sm hover:bg-gray-50" onClick={() => setAccountOpen(false)}>
                      My Orders
                    </Link>
                    {user.role === 'ADMIN' && (
                      <Link href="/admin" className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50" onClick={() => setAccountOpen(false)}>
                        <LayoutDashboard className="h-4 w-4" /> Admin Dashboard
                      </Link>
                    )}
                    {user.role === 'SELLER' && (
                      <Link href="/seller" className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50" onClick={() => setAccountOpen(false)}>
                        <LayoutDashboard className="h-4 w-4" /> Seller Dashboard
                      </Link>
                    )}
                    <button onClick={onLogout} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-red-600 hover:bg-gray-50">
                      <LogOut className="h-4 w-4" /> Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link href="/login" className="btn-primary ml-1 hidden sm:inline-flex">
                Login
              </Link>
            )}
          </div>
        </div>

        <div className="pb-2 md:hidden">
          <SearchBar />
        </div>

        <nav className="hidden items-center gap-1 overflow-x-auto border-t border-gray-100 py-1.5 md:flex">
          <Link href="/products" className="whitespace-nowrap rounded px-2 py-1 text-sm font-medium text-gray-700 hover:bg-primary-50">
            {t('allProducts')}
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/products?category=${c.slug}`}
              className="whitespace-nowrap rounded px-2 py-1 text-sm text-gray-600 hover:bg-primary-50"
            >
              <span className="mr-1">{c.icon}</span>
              {c.name}
            </Link>
          ))}
        </nav>

        {mobileOpen && (
          <nav className="grid grid-cols-2 gap-1 border-t border-gray-100 py-2 md:hidden">
            <Link href="/products" className="rounded px-2 py-1.5 text-sm hover:bg-primary-50">
              All Products
            </Link>
            {categories.map((c) => (
              <Link key={c.id} href={`/products?category=${c.slug}`} className="rounded px-2 py-1.5 text-sm hover:bg-primary-50">
                <span className="mr-1">{c.icon}</span>
                {c.name}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}