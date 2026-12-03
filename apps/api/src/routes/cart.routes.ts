import { Router } from 'express';
import type { Coupon } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { cartItemSchema } from '../validators.js';
import { computeTotals, effectivePrice, lineTotal, type PricedLine } from '../lib/pricing.js';

export const cartRouter = Router();
cartRouter.use(authenticate);

export async function getOrCreateCart(userId: string) {
  let cart = await prisma.cart.findUnique({ where: { userId } });
  if (!cart) cart = await prisma.cart.create({ data: { userId } });
  return cart;
}

export function isCouponUsable(coupon: Coupon | null, subtotal: number): boolean {
  if (!coupon || !coupon.isActive) return false;
  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) return false;
  if (coupon.expiresAt && coupon.expiresAt < now) return false;
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return false;
  if (subtotal < Number(coupon.minOrderValue)) return false;
  return true;
}

export async function buildCartResponse(userId: string) {
  const cart = await getOrCreateCart(userId);
  const items = await prisma.cartItem.findMany({
    where: { cartId: cart.id },
    include: { product: { include: { images: { orderBy: { position: 'asc' }, take: 1 }, inventory: true } } },
    orderBy: { createdAt: 'asc' },
  });

  const priced: PricedLine[] = items.map((it) => {
    const unit = effectivePrice(Number(it.product.price), it.product.discountPrice ? Number(it.product.discountPrice) : null);
    return {
      productId: it.productId,
      quantity: it.quantity,
      unitPrice: unit,
      taxPercent: Number(it.product.taxPercent),
      lineTotal: lineTotal(unit, it.quantity),
    };
  });

  const subtotal = priced.reduce((s, l) => s + l.lineTotal, 0);

  let coupon = cart.couponId
    ? await prisma.coupon.findUnique({ where: { id: cart.couponId } })
    : null;
  if (coupon && !isCouponUsable(coupon, subtotal)) {
    coupon = null;
    await prisma.cart.update({ where: { id: cart.id }, data: { couponId: null } });
  }

  const totals = computeTotals(priced, coupon);

  return {
    cartId: cart.id,
    coupon: coupon ? { code: coupon.code, type: coupon.type, value: Number(coupon.value) } : null,
    items: items.map((it, idx) => ({
      id: it.id,
      productId: it.productId,
      name: it.product.name,
      slug: it.product.slug,
      image: it.product.images[0]?.url ?? null,
      price: priced[idx].unitPrice,
      originalPrice: Number(it.product.price),
      taxPercent: priced[idx].taxPercent,
      quantity: it.quantity,
      lineTotal: priced[idx].lineTotal,
      inStock: (it.product.inventory?.quantity ?? 0) >= it.quantity,
      requiresPrescription: it.product.requiresPrescription,
    })),
    totals,
    count: items.reduce((s, l) => s + l.quantity, 0),
  };
}

cartRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await buildCartResponse(req.user!.id) });
  }),
);

cartRouter.post(
  '/items',
  validateBody(cartItemSchema),
  asyncHandler(async (req, res) => {
    const { productId, quantity } = req.body;
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { inventory: true },
    });
    if (!product || !product.isActive) throw ApiError.notFound('Product not available');
    if ((product.inventory?.quantity ?? 0) < quantity) {
      throw ApiError.badRequest('Requested quantity exceeds available stock');
    }
    const cart = await getOrCreateCart(req.user!.id);
    const existing = await prisma.cartItem.findUnique({
      where: { cartId_productId: { cartId: cart.id, productId } },
    });
    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: existing.quantity + quantity },
      });
    } else {
      await prisma.cartItem.create({ data: { cartId: cart.id, productId, quantity } });
    }
    res.status(201).json({ success: true, data: await buildCartResponse(req.user!.id) });
  }),
);

cartRouter.put(
  '/items/:productId',
  asyncHandler(async (req, res) => {
    const quantity = Number((req.body as { quantity?: number }).quantity);
    if (!Number.isInteger(quantity) || quantity < 1) throw ApiError.badRequest('Quantity must be >= 1');
    const cart = await getOrCreateCart(req.user!.id);
    const item = await prisma.cartItem.findUnique({
      where: { cartId_productId: { cartId: cart.id, productId: req.params.productId } },
    });
    if (!item) throw ApiError.notFound('Item not in cart');
    await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
    res.json({ success: true, data: await buildCartResponse(req.user!.id) });
  }),
);

cartRouter.delete(
  '/items/:productId',
  asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req.user!.id);
    await prisma.cartItem.deleteMany({
      where: { cartId: cart.id, productId: req.params.productId },
    });
    res.json({ success: true, data: await buildCartResponse(req.user!.id) });
  }),
);

cartRouter.post(
  '/coupon',
  asyncHandler(async (req, res) => {
    const code = String((req.body as { code?: string }).code ?? '').trim().toUpperCase();
    if (!code) throw ApiError.badRequest('Coupon code is required');
    const coupon = await prisma.coupon.findUnique({ where: { code } });
    if (!coupon) throw ApiError.notFound('Invalid coupon code');
    const cart = await getOrCreateCart(req.user!.id);
    const items = await prisma.cartItem.findMany({ where: { cartId: cart.id }, include: { product: true } });
    const subtotal = items.reduce((s, it) => s + effectivePrice(Number(it.product.price), it.product.discountPrice ? Number(it.product.discountPrice) : null) * it.quantity, 0);
    if (!isCouponUsable(coupon, subtotal)) throw ApiError.badRequest('Coupon is not applicable to this cart');
    await prisma.cart.update({ where: { id: cart.id }, data: { couponId: coupon.id } });
    res.json({ success: true, data: await buildCartResponse(req.user!.id) });
  }),
);

cartRouter.delete(
  '/coupon',
  asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req.user!.id);
    await prisma.cart.update({ where: { id: cart.id }, data: { couponId: null } });
    res.json({ success: true, data: await buildCartResponse(req.user!.id) });
  }),
);

cartRouter.delete(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req.user!.id);
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    await prisma.cart.update({ where: { id: cart.id }, data: { couponId: null } });
    res.json({ success: true, data: await buildCartResponse(req.user!.id) });
  }),
);