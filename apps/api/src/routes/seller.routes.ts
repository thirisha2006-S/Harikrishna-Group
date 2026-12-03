import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

export const sellerRouter = Router();
sellerRouter.use(authenticate, authorize('SELLER'));

async function requireSeller(userId: string) {
  const seller = await prisma.sellerProfile.findUnique({ where: { userId } });
  if (!seller) throw ApiError.notFound('Seller profile not found');
  if (!seller.isApproved) throw ApiError.forbidden('Your seller account is awaiting admin approval');
  return seller;
}

sellerRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const seller = await requireSeller(req.user!.id);
    const products = await prisma.product.count({ where: { sellerId: seller.id } });
    const orderItems = await prisma.orderItem.findMany({
      where: { sellerId: seller.id, order: { status: { notIn: ['CANCELLED'] } } },
      include: { order: true },
    });
    const totalSales = orderItems.reduce((s, it) => s + Number(it.lineTotal), 0);
    const commission = orderItems.reduce((s, it) => s + (Number(it.lineTotal) * Number(seller.commissionPct)) / 100, 0);
    res.json({
      success: true,
      data: {
        shopName: seller.shopName,
        isApproved: seller.isApproved,
        commissionPct: Number(seller.commissionPct),
        totalProducts: products,
        totalOrders: orderItems.length,
        totalSales,
        commission,
        earnings: Number(seller.earnings),
        recentItems: orderItems.slice(-10).reverse(),
      },
    });
  }),
);

sellerRouter.get(
  '/products',
  asyncHandler(async (req, res) => {
    const seller = await requireSeller(req.user!.id);
    const products = await prisma.product.findMany({
      where: { sellerId: seller.id },
      include: { images: true, inventory: true, category: true, brand: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: products });
  }),
);

sellerRouter.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const seller = await requireSeller(req.user!.id);
    const items = await prisma.orderItem.findMany({
      where: { sellerId: seller.id },
      include: { order: { include: { user: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: items });
  }),
);

sellerRouter.get(
  '/payouts',
  asyncHandler(async (req, res) => {
    const seller = await requireSeller(req.user!.id);
    const payouts = await prisma.payout.findMany({ where: { sellerId: seller.id }, orderBy: { createdAt: 'desc' } });
    res.json({ success: true, data: payouts });
  }),
);