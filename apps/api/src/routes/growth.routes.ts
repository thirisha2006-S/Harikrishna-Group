import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

export const growthRouter = Router();
export const publicGrowthRouter = Router();
growthRouter.use(authenticate);

// ---- Referral ----
growthRouter.get(
  '/referral',
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    const referredCount = await prisma.user.count({ where: { referredBy: req.user!.id } });
    res.json({ success: true, data: { code: user?.referralCode ?? null, referredCount } });
  }),
);

// ---- Loyalty ----
growthRouter.get(
  '/loyalty',
  asyncHandler(async (req, res) => {
    const profile = await prisma.customerProfile.findUnique({ where: { userId: req.user!.id } });
    res.json({ success: true, data: { points: profile?.loyaltyPoints ?? 0 } });
  }),
);

// ---- Flock profiles ----
const flockSchema = z.object({
  name: z.string().min(1).max(60),
  birdType: z.enum(['Layer', 'Broiler', 'Chick', 'Mixed']),
  breed: z.string().max(60).optional(),
  size: z.coerce.number().int().min(1).max(100000),
  ageWeeks: z.coerce.number().int().min(0).max(200).optional(),
  notes: z.string().max(300).optional(),
});

growthRouter.get(
  '/flock',
  asyncHandler(async (req, res) => {
    const flocks = await prisma.flockProfile.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' } });
    res.json({ success: true, data: flocks });
  }),
);

growthRouter.post(
  '/flock',
  validateBody(flockSchema),
  asyncHandler(async (req, res) => {
    const data = req.body;
    const flock = await prisma.flockProfile.create({
      data: {
        userId: req.user!.id,
        name: data.name,
        birdType: data.birdType,
        breed: data.breed ?? null,
        size: data.size,
        ageWeeks: data.ageWeeks ?? null,
        notes: data.notes ?? null,
      },
    });
    res.status(201).json({ success: true, data: flock });
  }),
);

growthRouter.delete(
  '/flock/:id',
  asyncHandler(async (req, res) => {
    await prisma.flockProfile.deleteMany({ where: { id: req.params.id, userId: req.user!.id } });
    res.json({ success: true, message: 'Flock removed' });
  }),
);

// ---- Price board (public) ----
publicGrowthRouter.get(
  '/prices',
  asyncHandler(async (_req, res) => {
    const rows = await prisma.pricePoint.findMany({ orderBy: { recordedAt: 'desc' }, take: 40 });
    const latest = new Map<string, (typeof rows)[number]>();
    for (const r of rows) {
      const key = `${r.category}-${r.location}`;
      if (!latest.has(key)) latest.set(key, r);
    }
    res.json({ success: true, data: [...latest.values()] });
  }),
);

// ---- Community ----
const postSchema = z.object({
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(2000),
  images: z.array(z.string().max(300)).default([]),
});

growthRouter.get(
  '/community',
  asyncHandler(async (_req, res) => {
    const posts = await prisma.communityPost.findMany({
      include: { user: { include: { customerProfile: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ success: true, data: posts });
  }),
);

growthRouter.post(
  '/community',
  validateBody(postSchema),
  asyncHandler(async (req, res) => {
    const data = req.body;
    if (!data.title.trim()) throw ApiError.badRequest('Title is required');
    const post = await prisma.communityPost.create({
      data: { userId: req.user!.id, title: data.title, body: data.body, images: data.images },
      include: { user: { include: { customerProfile: true } } },
    });
    res.status(201).json({ success: true, data: post });
  }),
);

growthRouter.post(
  '/community/:id/like',
  asyncHandler(async (req, res) => {
    const post = await prisma.communityPost.update({ where: { id: req.params.id }, data: { likes: { increment: 1 } } });
    res.json({ success: true, data: { likes: post.likes } });
  }),
);