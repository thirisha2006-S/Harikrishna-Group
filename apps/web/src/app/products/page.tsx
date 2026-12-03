'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { Spinner, EmptyState } from '@/components/ui';
import { api } from '@/lib/api';
import type { Product, Category, Brand } from '@/lib/types';

const SORTS = [
  { value: 'newest', label: 'Newest Arrivals' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'popularity', label: 'Popularity' },
  { value: 'rating', label: 'Customer Ratings' },
];

const ANIMALS = ['Cattle', 'Goat', 'Sheep', 'Dog', 'Cat', 'Poultry'];

function ProductsInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 12, totalPages: 1 });
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const sort = params.get('sort') ?? 'newest';
  const animal = params.get('animal') ?? '';
  const brand = params.get('brand') ?? '';
  const minPrice = params.get('minPrice') ?? '';
  const maxPrice = params.get('maxPrice') ?? '';
  const minRating = params.get('minRating') ?? '';
  const inStock = params.get('inStock') ?? '';
  const page = Number(params.get('page') ?? 1);

  useEffect(() => {
    api.categories().then((r) => setCategories(r.data)).catch(() => {});
    api.brands().then((r) => setBrands(r.data)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.products({
        q: q || undefined,
        category: category || undefined,
        sort,
        animal: animal || undefined,
        brand: brand || undefined,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        minRating: minRating || undefined,
        inStock: inStock || undefined,
        page,
        limit: 12,
      });
      setProducts(res.data);
      setMeta(res.meta);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [q, category, sort, animal, brand, minPrice, maxPrice, minRating, inStock, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    router.push(`/products?${next.toString()}`);
  };

  const clearAll = () => router.push('/products');

  const activeFilters = useMemo(
    () => [q, category, animal, brand, minPrice, maxPrice, minRating, inStock].filter(Boolean).length,
    [q, category, animal, brand, minPrice, maxPrice, minRating, inStock],
  );

  const FilterContent = (
    <div className="space-y-5">
      <div>
        <h3 className="mb-2 text-sm font-semibold text-gray-900">Category</h3>
        <div className="space-y-1">
          <button
            onClick={() => setParam('category', '')}
            className={`block w-full rounded px-2 py-1 text-left text-sm ${!category ? 'bg-primary-50 font-medium text-primary-900' : 'hover:bg-gray-50'}`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setParam('category', c.slug)}
              className={`block w-full rounded px-2 py-1 text-left text-sm ${category === c.slug ? 'bg-primary-50 font-medium text-primary-900' : 'hover:bg-gray-50'}`}
            >
              <span className="mr-1">{c.icon}</span>
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-gray-900">Animal Type</h3>
        <div className="flex flex-wrap gap-1.5">
          {ANIMALS.map((a) => (
            <button
              key={a}
              onClick={() => setParam('animal', animal === a ? '' : a)}
              className={`rounded-full border px-3 py-1 text-xs ${animal === a ? 'border-primary-600 bg-primary-50 text-primary-900' : 'border-gray-200 hover:border-gray-300'}`}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-gray-900">Brand</h3>
        <select value={brand} onChange={(e) => setParam('brand', e.target.value)} className="input">
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.slug}>{b.name}</option>
          ))}
        </select>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-gray-900">Price Range (₹)</h3>
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="Min"
            defaultValue={minPrice}
            onBlur={(e) => setParam('minPrice', e.target.value)}
            className="input"
          />
          <span className="text-gray-400">–</span>
          <input
            type="number"
            placeholder="Max"
            defaultValue={maxPrice}
            onBlur={(e) => setParam('maxPrice', e.target.value)}
            className="input"
          />
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-gray-900">Rating</h3>
        <div className="flex flex-wrap gap-1.5">
          {[4, 3, 2].map((r) => (
            <button
              key={r}
              onClick={() => setParam('minRating', minRating === String(r) ? '' : String(r))}
              className={`rounded-full border px-3 py-1 text-xs ${minRating === String(r) ? 'border-primary-600 bg-primary-50 text-primary-900' : 'border-gray-200 hover:border-gray-300'}`}
            >
              {r}★ & above
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-gray-900">Availability</h3>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={inStock === 'true'} onChange={(e) => setParam('inStock', e.target.checked ? 'true' : '')} />
          In stock only
        </label>
      </div>

      {activeFilters > 0 && (
        <button onClick={clearAll} className="btn-outline w-full">
          <X className="h-4 w-4" /> Clear all filters
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{q ? `Results for "${q}"` : category ? categories.find((c) => c.slug === category)?.name ?? 'Products' : 'All Products'}</h1>
          <p className="text-sm text-gray-500">{meta.total} products found</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-outline lg:hidden" onClick={() => setShowFilters(true)}>
            <SlidersHorizontal className="h-4 w-4" /> Filters {activeFilters > 0 && `(${activeFilters})`}
          </button>
          <select value={sort} onChange={(e) => setParam('sort', e.target.value)} className="input w-auto">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex gap-6">
        <aside className="hidden w-60 shrink-0 lg:block">
          <div className="card sticky top-28 p-4">{FilterContent}</div>
        </aside>

        <div className="flex-1">
          {loading ? (
            <div className="flex justify-center py-20"><Spinner /></div>
          ) : products.length === 0 ? (
            <EmptyState
              title="No products found"
              description="Try adjusting your filters or search terms."
              action={<button onClick={clearAll} className="btn-primary">Clear filters</button>}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
              {meta.totalPages > 1 && (
                <div className="mt-6 flex items-center justify-center gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setParam('page', String(page - 1))}
                    className="btn-outline"
                  >
                    Prev
                  </button>
                  <span className="text-sm text-gray-500">
                    Page {meta.page} of {meta.totalPages}
                  </span>
                  <button
                    disabled={page >= meta.totalPages}
                    onClick={() => setParam('page', String(page + 1))}
                    className="btn-outline"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {showFilters && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowFilters(false)} />
          <div className="absolute right-0 top-0 h-full w-80 overflow-auto bg-white p-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Filters</h2>
              <button onClick={() => setShowFilters(false)}><X className="h-5 w-5" /></button>
            </div>
            {FilterContent}
            <button onClick={() => setShowFilters(false)} className="btn-primary mt-4 w-full">Show results</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-20"><Spinner /></div>}>
      <ProductsInner />
    </Suspense>
  );
}