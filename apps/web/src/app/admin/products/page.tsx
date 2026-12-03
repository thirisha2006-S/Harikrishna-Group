'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { PageHeader, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import type { Product, Category, Brand } from '@/lib/types';
import { formatMoney } from '@/lib/format';
import { useToast } from '@/context/ToastContext';

interface FormState {
  name: string;
  shortDescription: string;
  description: string;
  categoryId: string;
  brandId: string;
  price: string;
  discountPrice: string;
  taxPercent: string;
  stock: string;
  requiresPrescription: boolean;
  isActive: boolean;
  suitableAnimals: string;
  images: string;
}

const EMPTY: FormState = {
  name: '',
  shortDescription: '',
  description: '',
  categoryId: '',
  brandId: '',
  price: '',
  discountPrice: '',
  taxPercent: '5',
  stock: '0',
  requiresPrescription: false,
  isActive: true,
  suitableAnimals: '',
  images: '',
};

export default function AdminProductsPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const load = () => {
    setLoading(true);
    Promise.all([api.products({ limit: 60 }), api.categories(), api.brands()])
      .then(([p, c, b]) => {
        setProducts(p.data);
        setCategories(c.data);
        setBrands(b.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setShowForm(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      shortDescription: p.shortDescription,
      description: p.description,
      categoryId: p.categoryId,
      brandId: p.brandId ?? '',
      price: String(p.price),
      discountPrice: p.discountPrice ? String(p.discountPrice) : '',
      taxPercent: String(p.taxPercent),
      stock: String(p.inventory?.quantity ?? 0),
      requiresPrescription: p.requiresPrescription,
      isActive: p.isActive,
      suitableAnimals: p.suitableAnimals.join(', '),
      images: p.images.map((i) => i.url).join('\n'),
    });
    setShowForm(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const body = {
      name: form.name,
      shortDescription: form.shortDescription,
      description: form.description,
      categoryId: form.categoryId,
      brandId: form.brandId || null,
      price: Number(form.price),
      discountPrice: form.discountPrice ? Number(form.discountPrice) : null,
      taxPercent: Number(form.taxPercent),
      stock: Number(form.stock),
      lowStockAt: 5,
      requiresPrescription: form.requiresPrescription,
      isActive: form.isActive,
      suitableAnimals: form.suitableAnimals.split(',').map((s) => s.trim()).filter(Boolean),
      images: form.images.split('\n').map((s) => s.trim()).filter(Boolean),
    };
    try {
      if (editing) await api.updateProduct(editing.id, body);
      else await api.createProduct(body);
      toast(editing ? 'Product updated' : 'Product created');
      setShowForm(false);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p: Product) => {
    if (!confirm(`Delete ${p.name}?`)) return;
    try {
      await api.deleteProduct(p.id);
      toast('Product deleted', 'info');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const filtered = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>;

  return (
    <div>
      <PageHeader
        title="Products"
        subtitle={`${products.length} products`}
        action={<button onClick={openCreate} className="btn-primary"><Plus className="h-4 w-4" /> Add Product</button>}
      />

      <div className="card mb-4 p-3">
        <input className="input" placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
            <tr>
              <th className="p-3">Product</th>
              <th className="p-3">Category</th>
              <th className="p-3">Price</th>
              <th className="p-3">Stock</th>
              <th className="p-3">Rx</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} className="border-t">
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-gray-50">
                      {p.images[0] && <Image src={p.images[0].url} alt="" fill sizes="40px" className="object-cover" />}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{p.name}</p>
                      <p className="text-xs text-gray-400">{p.brand?.name}</p>
                    </div>
                  </div>
                </td>
                <td className="p-3 text-gray-600">{p.category?.name}</td>
                <td className="p-3">{formatMoney(Number(p.price))}</td>
                <td className="p-3">{p.inventory?.quantity ?? 0}</td>
                <td className="p-3">{p.requiresPrescription ? <span className="badge bg-amber-100 text-amber-800">Yes</span> : '—'}</td>
                <td className="p-3"><span className={`badge ${p.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>{p.isActive ? 'Active' : 'Inactive'}</span></td>
                <td className="p-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => openEdit(p)} className="rounded p-1.5 hover:bg-gray-100"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => remove(p)} className="rounded p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/40 p-4">
          <div className="card w-full max-w-2xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{editing ? 'Edit Product' : 'Add Product'}</h2>
              <button onClick={() => setShowForm(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><label className="label">Name</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
              <div className="sm:col-span-2"><label className="label">Short Description</label><input className="input" value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} required /></div>
              <div className="sm:col-span-2"><label className="label">Description</label><textarea className="input h-20" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required /></div>
              <div><label className="label">Category</label><select className="input" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required><option value="">Select</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
              <div><label className="label">Brand</label><select className="input" value={form.brandId} onChange={(e) => setForm({ ...form, brandId: e.target.value })}><option value="">None</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
              <div><label className="label">Price (₹)</label><input type="number" className="input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required /></div>
              <div><label className="label">Discount Price (₹)</label><input type="number" className="input" value={form.discountPrice} onChange={(e) => setForm({ ...form, discountPrice: e.target.value })} /></div>
              <div><label className="label">Tax %</label><input type="number" className="input" value={form.taxPercent} onChange={(e) => setForm({ ...form, taxPercent: e.target.value })} /></div>
              <div><label className="label">Stock</label><input type="number" className="input" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></div>
              <div className="sm:col-span-2"><label className="label">Suitable Animals (comma separated)</label><input className="input" value={form.suitableAnimals} onChange={(e) => setForm({ ...form, suitableAnimals: e.target.value })} placeholder="Cattle, Goat, Dog" /></div>
              <div className="sm:col-span-2"><label className="label">Image URLs (one per line)</label><textarea className="input h-20" value={form.images} onChange={(e) => setForm({ ...form, images: e.target.value })} placeholder="https://..." /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.requiresPrescription} onChange={(e) => setForm({ ...form, requiresPrescription: e.target.checked })} /> Requires Prescription</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowForm(false)} className="btn-outline">Cancel</button>
                <button disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}