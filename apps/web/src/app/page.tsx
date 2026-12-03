'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ProductCard } from '@/components/ProductCard';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import type { Product, Category, PricePoint } from '@/lib/types';
import { TrendingUp, Users, Package, Stethoscope } from 'lucide-react';

const BANNERS = [
  { title: 'Complete Poultry & Hen Care', subtitle: 'Medicines, feed, vaccines & equipment for your flock', color: 'from-primary-800 to-primary-600', emoji: '🐔' },
  { title: 'Layer & Broiler Nutrition', subtitle: 'Layer mash, broiler starter & chick crumble', color: 'from-emerald-700 to-emerald-500', emoji: '🌾' },
  { title: 'Vaccination & Preventive Care', subtitle: 'Newcastle, Fowl Pox & biosecurity essentials', color: 'from-green-800 to-green-600', emoji: '💉' },
];

export default function HomePage() {
  const [data, setData] = useState<{ featured: Product[]; bestSelling: Product[]; newArrivals: Product[]; categories: Category[] } | null>(null);
  const [prices, setPrices] = useState<PricePoint[]>([]);
  const [banner, setBanner] = useState(0);

  useEffect(() => {
    api.home().then((r) => setData(r.data)).catch(() => setData(null));
    api.prices().then((r) => setPrices(r.data)).catch(() => {});
    const t = setInterval(() => setBanner((b) => (b + 1) % BANNERS.length), 5000);
    return () => clearInterval(t);
  }, []);

  if (!data) {
    return (
      <div className="mx-auto flex max-w-7xl justify-center px-4 py-20">
        <Spinner label="Loading marketplace..." />
      </div>
    );
  }

  const Section = ({ title, items, href }: { title: string; items: Product[]; href: string }) => (
    <section className="mb-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold text-gray-900">{title}</h2>
        <Link href={href} className="text-sm font-medium text-primary-800 hover:underline">
          View all →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.slice(0, 4).map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      {/* Hero banner */}
      <section className={`relative mb-8 overflow-hidden rounded-2xl bg-gradient-to-r ${BANNERS[banner].color} p-8 text-white sm:p-12`}>
        <div className="relative z-10 max-w-xl">
          <p className="mb-2 text-sm font-medium uppercase tracking-wide text-white/80">Harikrishna Group</p>
          <h1 className="text-3xl font-bold sm:text-4xl">{BANNERS[banner].title}</h1>
          <p className="mt-2 text-white/90">{BANNERS[banner].subtitle}</p>
          <Link href="/products" className="mt-5 inline-block rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-primary-900 hover:bg-primary-50">
            Shop Now
          </Link>
        </div>
        <div className="absolute -right-6 -top-6 text-[180px] opacity-20">{BANNERS[banner].emoji}</div>
        <div className="absolute bottom-4 right-6 flex gap-2">
          {BANNERS.map((_, i) => (
            <button
              key={i}
              onClick={() => setBanner(i)}
              className={`h-2 w-2 rounded-full ${i === banner ? 'bg-white' : 'bg-white/40'}`}
              aria-label={`Banner ${i + 1}`}
            />
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="mb-10">
        <h2 className="mb-4 text-xl font-bold text-gray-900">Shop by Category</h2>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {data.categories.map((c) => (
            <Link
              key={c.id}
              href={`/products?category=${c.slug}`}
              className="card flex flex-col items-center gap-1 p-4 text-center transition-shadow hover:shadow-md"
            >
              <span className="text-3xl">{c.icon ?? '🐾'}</span>
              <span className="text-xs font-medium text-gray-700">{c.name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Quick links */}
      <section className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/doctor-chat" className="card flex items-center gap-3 p-4 transition-shadow hover:shadow-md">
          <Stethoscope className="h-6 w-6 text-primary-700" />
          <div><p className="text-sm font-semibold text-gray-900">Ask a Doctor</p><p className="text-xs text-gray-500">Free poultry care chat</p></div>
        </Link>
        <Link href="/community" className="card flex items-center gap-3 p-4 transition-shadow hover:shadow-md">
          <Users className="h-6 w-6 text-primary-700" />
          <div><p className="text-sm font-semibold text-gray-900">Farmer Community</p><p className="text-xs text-gray-500">Tips & questions</p></div>
        </Link>
        <Link href="/coop-builder" className="card flex items-center gap-3 p-4 transition-shadow hover:shadow-md">
          <Package className="h-6 w-6 text-primary-700" />
          <div><p className="text-sm font-semibold text-gray-900">Coop Kit Builder</p><p className="text-xs text-gray-500">One-tap bundles</p></div>
        </Link>
        <Link href="/products" className="card flex items-center gap-3 p-4 transition-shadow hover:shadow-md">
          <TrendingUp className="h-6 w-6 text-primary-700" />
          <div><p className="text-sm font-semibold text-gray-900">Live Price Board</p><p className="text-xs text-gray-500">Today's rates</p></div>
        </Link>
      </section>

      {/* Live price board */}
      {prices.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-gray-900"><TrendingUp className="h-5 w-5 text-primary-700" /> Live Market Prices</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {prices.slice(0, 8).map((p) => (
              <div key={p.id} className="card p-4">
                <p className="text-xs font-medium uppercase text-gray-500">{p.category.replace('_', ' ')}</p>
                <p className="mt-1 text-lg font-bold text-primary-800">₹{p.price}<span className="text-xs font-normal text-gray-400">/{p.unit}</span></p>
                <p className="text-xs text-gray-400">{p.location}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <Section title="Featured Products" items={data.featured} href="/products?sort=rating" />
      <Section title="Best Sellers" items={data.bestSelling} href="/products?sort=popularity" />
      <Section title="New Arrivals" items={data.newArrivals} href="/products?sort=newest" />

      {/* Trust badges */}
      <section className="mb-6 grid gap-3 sm:grid-cols-3">
        {[
          { icon: '✅', title: 'Genuine Products', text: 'Sourced from trusted brands and vendors.' },
          { icon: '🔒', title: 'Secure Payments', text: 'Razorpay-secured UPI, cards & net banking.' },
          { icon: '🚚', title: 'Fast Delivery', text: 'Careful handling and doorstep delivery.' },
        ].map((f) => (
          <div key={f.title} className="card flex items-center gap-3 p-4">
            <span className="text-2xl">{f.icon}</span>
            <div>
              <p className="text-sm font-semibold text-gray-900">{f.title}</p>
              <p className="text-xs text-gray-500">{f.text}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}