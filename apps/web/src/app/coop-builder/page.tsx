'use client';

import { useState } from 'react';
import { Plus, Check, Package } from 'lucide-react';
import { PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { useStore } from '@/context/StoreContext';
import { useToast } from '@/context/ToastContext';

interface Kit {
  id: string;
  name: string;
  tagline: string;
  categories: string[];
  searchTerms: string[];
}

const KITS: Kit[] = [
  {
    id: 'layer-kit',
    name: 'Layer Starter Kit',
    tagline: 'Everything a new layer flock needs',
    categories: ['Layer Feed', 'Feed Supplement'],
    searchTerms: ['layer', 'oyster', 'calcium'],
  },
  {
    id: 'broiler-kit',
    name: 'Broiler Grow Kit',
    tagline: 'Fast growth essentials for broilers',
    categories: ['Broiler Feed', 'Growth Promoter'],
    searchTerms: ['broiler', 'growth'],
  },
  {
    id: 'vaccine-kit',
    name: 'Vaccination Kit',
    tagline: 'Core vaccines + dewormer',
    categories: ['Vaccine', 'Dewormer'],
    searchTerms: ['vaccine', 'dewormer'],
  },
];

export default function CoopKitPage() {
  const { addToCart } = useStore();
  const { toast } = useToast();
  const [added, setAdded] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);

  const buildKit = async (kit: Kit) => {
    setLoading(kit.id);
    try {
      const picks: { id: string; name: string }[] = [];
      for (const term of kit.searchTerms) {
        const res = await api.products({ q: term, limit: 10 });
        const found = res.data;
        const match = found.find((p) => !picks.some((x) => x.id === p.id));
        if (match) picks.push(match);
        if (picks.length >= 3) break;
      }
      if (picks.length === 0) {
        toast('No matching products found for this kit', 'error');
        return;
      }
      for (const p of picks) await addToCart(p.id, 1);
      setAdded(kit.id);
      toast(`${kit.name}: ${picks.length} items added to cart`);
      setTimeout(() => setAdded(null), 2500);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <PageHeader title="Coop Kit Builder" subtitle="One tap to add a ready-made bundle of farm essentials to your cart" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {KITS.map((kit) => (
          <div key={kit.id} className="card flex flex-col p-5">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-primary-50 text-primary-700">
              <Package className="h-6 w-6" />
            </div>
            <h3 className="font-semibold text-gray-900">{kit.name}</h3>
            <p className="mt-1 flex-1 text-sm text-gray-500">{kit.tagline}</p>
            <div className="mt-3 flex flex-wrap gap-1">
              {kit.categories.map((c) => (
                <span key={c} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">{c}</span>
              ))}
            </div>
            <button
              onClick={() => buildKit(kit)}
              disabled={loading === kit.id}
              className="btn-primary mt-4 w-full"
            >
              {added === kit.id ? <><Check className="h-4 w-4" /> Added</> : loading === kit.id ? 'Building...' : <><Plus className="h-4 w-4" /> Add Kit to Cart</>}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}