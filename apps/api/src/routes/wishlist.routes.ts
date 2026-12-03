import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

export const wishlistRouter = Router();
wishlistRouter.use(authenticate);

async function getOrCreateWishlist(userId: string) {
  let wishlist = await prisma.wishlist.findUnique({ where: { userId } });
  if (!wishlist) wishlist = await prisma.wishlist.create({ data: { userId } });
  return wishlist;
}

async function listWishlist(userId: string) {
  const wishlist = await getOrCreateWishlist(userId);
  const items = await prisma.wishlistItem.findMany({
    where: { wishlistId: wishlist.id },
    include: { product: { include: { images: { orderBy: { position: 'asc' }, take: 1 }, inventory: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return items.map((it) => ({
    id: it.id,
    productId: it.productId,
    name: it.product.name,
    slug: it.product.slug,
    image: it.product.images[0]?.url ?? null,
    price: Number(it.product.price),
    discountPrice: it.product.discountPrice ? Number(it.product.discountPrice) : null,
    ratingAvg: Number(it.product.ratingAvg),
    inStock: (it.product.inventory?.quantity ?? 0) > 0,
  }));
}

wishlistRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await listWishlist(req.user!.id) });
  }),
);

wishlistRouter.post(
  '/items',
  asyncHandler(async (req, res) => {
    const productId = String((req.body as { productId?: string }).productId ?? '');
    if (!productId) throw ApiError.badRequest('productId is required');
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw ApiError.notFound('Product not found');
    const wishlist = await getOrCreateWishlist(req.user!.id);
    await prisma.wishlistItem.upsert({
      where: { wishlistId_productId: { wishlistId: wishlist.id, productId } },
      update: {},
      create: { wishlistId: wishlist.id, productId },
    });
    res.status(201).json({ success: true, data: await listWishlist(req.user!.id) });
  }),
);

wishlistRouter.delete(
  '/items/:productId',
  asyncHandler(async (req, res) => {
    const wishlist = await getOrCreateWishlist(req.user!.id);
    await prisma.wishlistItem.deleteMany({
      where: { wishlistId: wishlist.id, productId: req.params.productId },
    });
    res.json({ success: true, data: await listWishlist(req.user!.id) });
  }),
);