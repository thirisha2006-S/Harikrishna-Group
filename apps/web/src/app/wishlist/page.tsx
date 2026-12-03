'use client';

import Link from 'next/link';
import Image from 'next/image';
import { ShoppingCart, Trash2, Star } from 'lucide-react';
import { Protected } from '@/components/Protected';
import { EmptyState, PageHeader, Spinner } from '@/components/ui';
import { useStore } from '@/context/StoreContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { formatMoney, effectivePrice } from '@/lib/format';

function WishlistInner() {
  const { wishlist, removeFromWishlist, addToCart } = useStore();
  const { loading } = useAuth();
  const { toast } = useToast();

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>;

  const onMove = async (productId: string, name: string) => {
    try {
      await addToCart(productId, 1);
      await removeFromWishlist(productId);
      toast(`${name} moved to cart`);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <PageHeader title="My Wishlist" subtitle={`${wishlist.length} saved item(s)`} />
      {wishlist.length === 0 ? (
        <EmptyState
          title="Your wishlist is empty"
          description="Tap the heart on any product to save it here."
          action={<Link href="/products" className="btn-primary">Browse Products</Link>}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {wishlist.map((item) => (
            <div key={item.id} className="card flex flex-col overflow-hidden">
              <div className="relative aspect-square bg-gray-50">
                <Link href={`/products/${item.slug}`}>
                  {item.image ? <Image src={item.image} alt={item.name} fill sizes="25vw" className="object-cover" /> : <div className="flex h-full items-center justify-center text-3xl">🐾</div>}
                </Link>
                <button
                  onClick={() => removeFromWishlist(item.productId)}
                  className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 shadow-sm"
                >
                  <Trash2 className="h-4 w-4 text-gray-500" />
                </button>
              </div>
              <div className="flex flex-1 flex-col p-3">
                <Link href={`/products/${item.slug}`} className="line-clamp-2 text-sm font-medium text-gray-900 hover:text-primary-800">{item.name}</Link>
                <div className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {Number(item.ratingAvg).toFixed(1)}
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-semibold text-gray-900">{formatMoney(effectivePrice({ price: item.price, discountPrice: item.discountPrice }))}</span>
                  {item.discountPrice && item.discountPrice < item.price && <span className="text-xs text-gray-400 line-through">{formatMoney(item.price)}</span>}
                </div>
                <button
                  onClick={() => onMove(item.productId, item.name)}
                  disabled={!item.inStock}
                  className="btn-primary mt-3 w-full"
                >
                  <ShoppingCart className="h-4 w-4" /> {item.inStock ? 'Move to Cart' : 'Out of Stock'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function WishlistPage() {
  return (
    <Protected>
      <WishlistInner />
    </Protected>
  );
}