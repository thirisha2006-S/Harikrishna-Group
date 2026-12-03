import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { reviewSchema } from '../validators.js';
import { round2 } from '../utils/helpers.js';

export const reviewRouter = Router();

async function recomputeRating(productId: string): Promise<void> {
  const agg = await prisma.review.aggregate({
    where: { productId, status: 'APPROVED' },
    _avg: { rating: true },
    _count: true,
  });
  await prisma.product.update({
    where: { id: productId },
    data: {
      ratingAvg: round2(agg._avg.rating ?? 0),
      ratingCount: agg._count,
    },
  });
}

reviewRouter.get(
  '/product/:productId',
  asyncHandler(async (req, res) => {
    const reviews = await prisma.review.findMany({
      where: { productId: req.params.productId, status: 'APPROVED' },
      include: { user: { include: { customerProfile: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: reviews });
  }),
);

reviewRouter.post(
  '/',
  authenticate,
  validateBody(reviewSchema),
  asyncHandler(async (req, res) => {
    const { productId, rating, title, body, images } = req.body;
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw ApiError.notFound('Product not found');

    // Verified purchase check
    const purchased = await prisma.orderItem.findFirst({
      where: { productId, order: { userId: req.user!.id, status: { in: ['DELIVERED', 'SHIPPED', 'OUT_FOR_DELIVERY'] } } },
    });

    const review = await prisma.review.create({
      data: {
        productId,
        userId: req.user!.id,
        rating,
        title: title ?? null,
        body,
        images,
        isVerifiedPurchase: Boolean(purchased),
        status: 'APPROVED',
      },
    });
    await recomputeRating(productId);
    res.status(201).json({ success: true, data: review });
  }),
);

reviewRouter.post(
  '/:id/report',
  authenticate,
  asyncHandler(async (req, res) => {
    // Lightweight report: flag the review for moderation.
    const review = await prisma.review.findUnique({ where: { id: req.params.id } });
    if (!review) throw ApiError.notFound('Review not found');
    await prisma.review.update({ where: { id: req.params.id }, data: { status: 'PENDING' } });
    await recomputeRating(review.productId);
    res.json({ success: true, message: 'Review reported and flagged for moderation' });
  }),
);

// Admin moderation
reviewRouter.get(
  '/admin/all',
  authenticate,
  authorize('ADMIN'),
  asyncHandler(async (_req, res) => {
    const reviews = await prisma.review.findMany({
      include: { user: { include: { customerProfile: true } }, product: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: reviews });
  }),
);

reviewRouter.post(
  '/admin/:id/moderate',
  authenticate,
  authorize('ADMIN'),
  asyncHandler(async (req, res) => {
    const decision = String((req.body as { decision?: string }).decision);
    if (!['APPROVED', 'REJECTED'].includes(decision)) throw ApiError.badRequest('Invalid decision');
    const review = await prisma.review.update({
      where: { id: req.params.id },
      data: { status: decision as never },
    });
    await recomputeRating(review.productId);
    res.json({ success: true, data: review });
  }),
);