'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Heart, ShoppingCart, Star } from 'lucide-react';
import { useState } from 'react';
import type { Product } from '@/lib/types';
import { formatMoney, discountPercent, effectivePrice } from '@/lib/format';
import { useStore } from '@/context/StoreContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useRouter } from 'next/navigation';

export function ProductCard({ product }: { product: Product }) {
  const { addToCart, addToWishlist, removeFromWishlist, wishlist } = useStore();
  const { user } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const wished = wishlist.some((w) => w.productId === product.id);
  const price = effectivePrice(product);
  const off = discountPercent(product.price, product.discountPrice);
  const inStock = (product.inventory?.quantity ?? 0) > 0;

  const onAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!user) {
      router.push('/login');
      return;
    }
    setAdding(true);
    try {
      await addToCart(product.id, 1);
      toast(`${product.name} added to cart`);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setAdding(false);
    }
  };

  const onWish = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!user) {
      router.push('/login');
      return;
    }
    try {
      if (wished) {
        await removeFromWishlist(product.id);
        toast('Removed from wishlist', 'info');
      } else {
        await addToWishlist(product.id);
        toast('Added to wishlist');
      }
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  return (
    <div className="card group flex flex-col overflow-hidden transition-shadow hover:shadow-md">
      <div className="relative aspect-square overflow-hidden bg-gray-50">
        <Link href={`/products/${product.slug}`}>
          {product.images[0] ? (
            <Image
              src={product.images[0].url}
              alt={product.name}
              fill
              sizes="(max-width: 768px) 50vw, 25vw"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-4xl">🐾</div>
          )}
        </Link>
        {off > 0 && (
          <span className="absolute left-2 top-2 rounded bg-primary-800 px-1.5 py-0.5 text-[10px] font-semibold text-white">
            {off}% OFF
          </span>
        )}
        <button
          onClick={onWish}
          className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 shadow-sm hover:bg-white"
          aria-label="Wishlist"
        >
          <Heart className={`h-4 w-4 ${wished ? 'fill-red-500 text-red-500' : 'text-gray-500'}`} />
        </button>
        {product.requiresPrescription && (
          <span className="absolute bottom-2 left-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
            Rx Required
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3">
        <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">{product.brand?.name ?? 'Generic'}</p>
        <Link href={`/products/${product.slug}`} className="line-clamp-2 text-sm font-medium text-gray-900 hover:text-primary-800">
          {product.name}
        </Link>
        <div className="mt-1 flex items-center gap-1 text-xs text-gray-500">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          {Number(product.ratingAvg).toFixed(1)}
          <span className="text-gray-400">({product.ratingCount})</span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-base font-semibold text-gray-900">{formatMoney(price)}</span>
          {off > 0 && <span className="text-xs text-gray-400 line-through">{formatMoney(product.price)}</span>}
        </div>
        {!inStock && <p className="mt-1 text-xs text-red-600">Out of stock</p>}
        <div className="mt-3 flex gap-2">
          <button onClick={onAdd} disabled={adding || !inStock} className="btn-primary flex-1">
            <ShoppingCart className="h-4 w-4" />
            {adding ? 'Adding...' : 'Add'}
          </button>
        </div>
      </div>
    </div>
  );
}