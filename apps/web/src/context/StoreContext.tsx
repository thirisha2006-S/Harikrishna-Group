'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import type { Cart, WishlistItem } from '@/lib/types';
import { useAuth } from './AuthContext';

interface StoreContextValue {
  cart: Cart | null;
  wishlist: WishlistItem[];
  cartCount: number;
  loadingCart: boolean;
  refreshCart: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  addToCart: (productId: string, quantity?: number) => Promise<void>;
  updateCartItem: (productId: string, quantity: number) => Promise<void>;
  removeCartItem: (productId: string) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  removeCoupon: () => Promise<void>;
  addToWishlist: (productId: string) => Promise<void>;
  removeFromWishlist: (productId: string) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [loadingCart, setLoadingCart] = useState(false);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCart(null);
      return;
    }
    setLoadingCart(true);
    try {
      const res = await api.cart();
      setCart(res.data);
    } catch {
      setCart(null);
    } finally {
      setLoadingCart(false);
    }
  }, [user]);

  const refreshWishlist = useCallback(async () => {
    if (!user) {
      setWishlist([]);
      return;
    }
    try {
      const res = await api.wishlist();
      setWishlist(res.data);
    } catch {
      setWishlist([]);
    }
  }, [user]);

  useEffect(() => {
    void refreshCart();
    void refreshWishlist();
  }, [refreshCart, refreshWishlist]);

  const addToCart = useCallback(
    async (productId: string, quantity = 1) => {
      const res = await api.addToCart(productId, quantity);
      setCart(res.data);
    },
    [],
  );
  const updateCartItem = useCallback(async (productId: string, quantity: number) => {
    const res = await api.updateCartItem(productId, quantity);
    setCart(res.data);
  }, []);
  const removeCartItem = useCallback(async (productId: string) => {
    const res = await api.removeCartItem(productId);
    setCart(res.data);
  }, []);
  const applyCoupon = useCallback(async (code: string) => {
    const res = await api.applyCoupon(code);
    setCart(res.data);
  }, []);
  const removeCoupon = useCallback(async () => {
    const res = await api.removeCoupon();
    setCart(res.data);
  }, []);
  const addToWishlist = useCallback(async (productId: string) => {
    const res = await api.addToWishlist(productId);
    setWishlist(res.data);
  }, []);
  const removeFromWishlist = useCallback(async (productId: string) => {
    const res = await api.removeFromWishlist(productId);
    setWishlist(res.data);
  }, []);

  const cartCount = cart?.count ?? 0;

  return (
    <StoreContext.Provider
      value={{
        cart,
        wishlist,
        cartCount,
        loadingCart,
        refreshCart,
        refreshWishlist,
        addToCart,
        updateCartItem,
        removeCartItem,
        applyCoupon,
        removeCoupon,
        addToWishlist,
        removeFromWishlist,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}