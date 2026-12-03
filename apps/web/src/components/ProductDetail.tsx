'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Heart, ShoppingCart, Star, Minus, Plus, ShieldCheck, Truck, RotateCcw } from 'lucide-react';
import { Spinner } from '@/components/ui';
import { ProductCard } from '@/components/ProductCard';
import { api } from '@/lib/api';
import type { Product, Review } from '@/lib/types';
import { formatMoney, discountPercent, effectivePrice } from '@/lib/format';
import { useStore } from '@/context/StoreContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export function ProductDetail({ slug }: { slug: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const { addToCart, addToWishlist, removeFromWishlist, wishlist } = useStore();
  const { toast } = useToast();
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState<'description' | 'specs' | 'reviews'>('description');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewBody, setReviewBody] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .product(slug)
      .then((r) => {
        setProduct(r.data);
        setActiveImg(0);
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
    api.related(slug).then((r) => setRelated(r.data)).catch(() => setRelated([]));
  }, [slug]);

  if (loading) {
    return <div className="mx-auto flex max-w-7xl justify-center px-4 py-20"><Spinner /></div>;
  }
  if (!product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center">
        <h1 className="text-xl font-semibold">Product not found</h1>
        <Link href="/products" className="btn-primary mt-4">Browse products</Link>
      </div>
    );
  }

  const price = effectivePrice(product);
  const off = discountPercent(product.price, product.discountPrice);
  const inStock = (product.inventory?.quantity ?? 0) > 0;
  const wished = wishlist.some((w) => w.productId === product.id);

  const requireLogin = () => {
    if (!user) {
      router.push('/login');
      return false;
    }
    return true;
  };

  const onAdd = async (buyNow = false) => {
    if (!requireLogin()) return;
    setAdding(true);
    try {
      await addToCart(product!.id, qty);
      toast(`${product!.name} added to cart`);
      if (buyNow) router.push('/checkout');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setAdding(false);
    }
  };

  const onWish = async () => {
    if (!requireLogin()) return;
    try {
      if (wished) {
        await removeFromWishlist(product!.id);
        toast('Removed from wishlist', 'info');
      } else {
        await addToWishlist(product!.id);
        toast('Added to wishlist');
      }
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const submitReview = async () => {
    if (!requireLogin()) return;
    setSubmittingReview(true);
    try {
      await api.createReview({ productId: product!.id, rating: reviewRating, body: reviewBody });
      toast('Review submitted');
      setReviewBody('');
      const r = await api.product(slug);
      setProduct(r.data);
      setTab('reviews');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <nav className="mb-4 text-sm text-gray-500">
        <Link href="/" className="hover:text-primary-800">Home</Link> /{' '}
        <Link href="/products" className="hover:text-primary-800">Products</Link> /{' '}
        <span className="text-gray-700">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Gallery */}
        <div>
          <div className="card relative aspect-square overflow-hidden">
            {product.images[activeImg] ? (
              <Image src={product.images[activeImg].url} alt={product.name} fill sizes="50vw" className="object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-6xl">🐾</div>
            )}
          </div>
          {product.images.length > 1 && (
            <div className="mt-3 flex gap-2">
              {product.images.map((img, i) => (
                <button
                  key={img.id}
                  onClick={() => setActiveImg(i)}
                  className={`relative h-20 w-20 overflow-hidden rounded-lg border-2 ${i === activeImg ? 'border-primary-700' : 'border-transparent'}`}
                >
                  <Image src={img.url} alt="" fill sizes="80px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-primary-700">{product.brand?.name ?? 'Generic'}</p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">{product.name}</h1>
          <div className="mt-2 flex items-center gap-2 text-sm">
            <span className="flex items-center gap-1 font-medium text-gray-700">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> {Number(product.ratingAvg).toFixed(1)}
            </span>
            <span className="text-gray-400">({product.ratingCount} ratings)</span>
            <span className="text-gray-300">|</span>
            <span className="text-gray-500">{product.soldCount} sold</span>
          </div>

          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-3xl font-bold text-gray-900">{formatMoney(price)}</span>
            {off > 0 && (
              <>
                <span className="text-lg text-gray-400 line-through">{formatMoney(product.price)}</span>
                <span className="badge bg-primary-100 text-primary-900">{off}% off</span>
              </>
            )}
          </div>
          <p className="text-xs text-gray-400">Inclusive of all taxes</p>

          {product.requiresPrescription && (
            <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              Prescription required. A valid prescription must be uploaded and verified before this order can be fulfilled.
            </div>
          )}

          <div className="mt-4 flex items-center gap-2">
            <span className={`badge ${inStock ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}>
              {inStock ? 'In Stock' : 'Out of Stock'}
            </span>
            {inStock && <span className="text-xs text-gray-500">{product.inventory?.quantity} available</span>}
          </div>

          <div className="mt-5 flex items-center gap-3">
            <div className="flex items-center rounded-lg border border-gray-300">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-2"><Minus className="h-4 w-4" /></button>
              <span className="w-10 text-center text-sm font-medium">{qty}</span>
              <button onClick={() => setQty((q) => Math.min(product.inventory?.quantity ?? 99, q + 1))} className="p-2"><Plus className="h-4 w-4" /></button>
            </div>
            <button onClick={onWish} className="btn-outline">
              <Heart className={`h-4 w-4 ${wished ? 'fill-red-500 text-red-500' : ''}`} /> {wished ? 'Wishlisted' : 'Wishlist'}
            </button>
          </div>

          <div className="mt-4 flex gap-3">
            <button onClick={() => onAdd(false)} disabled={adding || !inStock} className="btn-secondary flex-1">
              <ShoppingCart className="h-4 w-4" /> {adding ? 'Adding...' : 'Add to Cart'}
            </button>
            <button onClick={() => onAdd(true)} disabled={adding || !inStock} className="btn-primary flex-1">
              Buy Now
            </button>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-2 border-t border-gray-100 pt-4 text-center text-xs text-gray-500">
            <div className="flex flex-col items-center gap-1"><Truck className="h-5 w-5 text-primary-700" /> Free delivery over ₹500</div>
            <div className="flex flex-col items-center gap-1"><RotateCcw className="h-5 w-5 text-primary-700" /> Easy 7-day returns</div>
            <div className="flex flex-col items-center gap-1"><ShieldCheck className="h-5 w-5 text-primary-700" /> Genuine products</div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-10">
        <div className="flex gap-4 border-b border-gray-200">
          {(['description', 'specs', 'reviews'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`-mb-px border-b-2 px-2 py-2 text-sm font-medium capitalize ${tab === t ? 'border-primary-800 text-primary-900' : 'border-transparent text-gray-500'}`}
            >
              {t === 'specs' ? 'Specifications' : t}
            </button>
          ))}
        </div>

        <div className="py-5 text-sm text-gray-700">
          {tab === 'description' && (
            <div className="space-y-4">
              <p>{product.description}</p>
              {product.composition && (
                <div><h4 className="mb-1 font-semibold text-gray-900">Composition / Ingredients</h4><p>{product.composition}</p></div>
              )}
              {product.usageInfo && (
                <div><h4 className="mb-1 font-semibold text-gray-900">Usage Information</h4><p>{product.usageInfo}</p></div>
              )}
              {product.storageInfo && (
                <div><h4 className="mb-1 font-semibold text-gray-900">Storage Instructions</h4><p>{product.storageInfo}</p></div>
              )}
              {product.shelfLife && (
                <div><h4 className="mb-1 font-semibold text-gray-900">Shelf Life / Expiry</h4><p>{product.shelfLife}</p></div>
              )}
              <div>
                <h4 className="mb-1 font-semibold text-gray-900">Suitable Animals</h4>
                <div className="flex flex-wrap gap-1.5">
                  {product.suitableAnimals.map((a) => (
                    <span key={a} className="badge bg-primary-50 text-primary-900">{a}</span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'specs' && (
            <table className="w-full text-sm">
              <tbody>
                <tr className="border-b"><td className="py-2 font-medium text-gray-900">Brand</td><td className="py-2">{product.brand?.name ?? 'Generic'}</td></tr>
                <tr className="border-b"><td className="py-2 font-medium text-gray-900">Category</td><td className="py-2">{product.category?.name}</td></tr>
                <tr className="border-b"><td className="py-2 font-medium text-gray-900">Tax</td><td className="py-2">{product.taxPercent}%</td></tr>
                {product.specifications && Object.entries(product.specifications).map(([k, v]) => (
                  <tr key={k} className="border-b"><td className="py-2 font-medium text-gray-900 capitalize">{k}</td><td className="py-2">{String(v)}</td></tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'reviews' && (
            <div className="space-y-6">
              <div className="card p-4">
                <h4 className="mb-2 font-semibold text-gray-900">Write a review</h4>
                <div className="mb-2 flex gap-1">
                  {[1, 2, 3, 4, 5].map((r) => (
                    <button key={r} onClick={() => setReviewRating(r)}>
                      <Star className={`h-5 w-5 ${r <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
                    </button>
                  ))}
                </div>
                <textarea
                  value={reviewBody}
                  onChange={(e) => setReviewBody(e.target.value)}
                  placeholder="Share your experience with this product..."
                  className="input mb-2 h-24"
                />
                <button onClick={submitReview} disabled={submittingReview || !reviewBody.trim()} className="btn-primary">
                  {submittingReview ? 'Submitting...' : 'Submit Review'}
                </button>
              </div>

              {(product.reviews ?? []).length === 0 ? (
                <p className="text-gray-500">No reviews yet. Be the first to review this product.</p>
              ) : (
                <div className="space-y-4">
                  {(product.reviews as Review[]).map((rev) => (
                    <div key={rev.id} className="border-b border-gray-100 pb-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="flex">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star key={i} className={`h-3.5 w-3.5 ${i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-200'}`} />
                            ))}
                          </div>
                          {rev.isVerifiedPurchase && <span className="badge bg-green-100 text-green-800">Verified Purchase</span>}
                        </div>
                        <span className="text-xs text-gray-400">{new Date(rev.createdAt).toLocaleDateString('en-IN')}</span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-gray-900">
                        {rev.user?.customerProfile ? `${rev.user.customerProfile.firstName} ${rev.user.customerProfile.lastName}` : 'Customer'}
                      </p>
                      {rev.title && <p className="text-sm font-semibold text-gray-800">{rev.title}</p>}
                      <p className="mt-1 text-sm text-gray-600">{rev.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-bold text-gray-900">Related Products</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}