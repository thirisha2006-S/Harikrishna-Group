import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { slugify } from '../utils/helpers.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { upload, publicUrl } from '../middleware/upload.js';
import { categorySchema, brandSchema, productSchema } from '../validators.js';

export const catalogRouter = Router();

// ---------------- Categories ----------------

catalogRouter.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const categories = await prisma.category.findMany({
      include: { children: true },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: categories });
  }),
);

catalogRouter.get(
  '/categories/:slug',
  asyncHandler(async (req, res) => {
    const category = await prisma.category.findFirst({
      where: { slug: req.params.slug },
      include: { children: true },
    });
    if (!category) throw ApiError.notFound('Category not found');
    res.json({ success: true, data: category });
  }),
);

// ---------------- Brands ----------------

catalogRouter.get(
  '/brands',
  asyncHandler(async (_req, res) => {
    const brands = await prisma.brand.findMany({ orderBy: { name: 'asc' } });
    res.json({ success: true, data: brands });
  }),
);

// ---------------- Products (public) ----------------

const productInclude = {
  brand: true,
  category: true,
  images: { orderBy: { position: 'asc' } },
  inventory: true,
} satisfies Prisma.ProductInclude;

catalogRouter.get(
  '/products',
  asyncHandler(async (req, res) => {
    const q = req.query;
    const page = Math.max(1, Number(q.page ?? 1));
    const limit = Math.min(60, Math.max(1, Number(q.limit ?? 12)));

    const where: Prisma.ProductWhereInput = { isActive: true };

    if (q.q) {
      const term = String(q.q).trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { shortDescription: { contains: term, mode: 'insensitive' } },
        { brand: { name: { contains: term, mode: 'insensitive' } } },
      ];
    }
    if (q.category) {
      const cat = await prisma.category.findFirst({ where: { slug: String(q.category) } });
      where.categoryId = cat ? cat.id : String(q.category);
    }
    if (q.animal) {
      where.suitableAnimals = { has: String(q.animal) };
    }
    if (q.brand) {
      const brand = await prisma.brand.findFirst({ where: { slug: String(q.brand) } });
      where.brandId = brand ? brand.id : String(q.brand);
    }
    if (q.minPrice || q.maxPrice) {
      where.price = {};
      if (q.minPrice) where.price.gte = Number(q.minPrice);
      if (q.maxPrice) where.price.lte = Number(q.maxPrice);
    }
    if (q.minRating) {
      where.ratingAvg = { gte: Number(q.minRating) };
    }
    if (String(q.inStock) === 'true') {
      where.inventory = { quantity: { gt: 0 } };
    }

    const orderBy: Prisma.ProductOrderByWithRelationInput[] = (() => {
      switch (q.sort) {
        case 'price-asc':
          return [{ price: 'asc' }];
        case 'price-desc':
          return [{ price: 'desc' }];
        case 'popularity':
          return [{ soldCount: 'desc' }];
        case 'newest':
          return [{ createdAt: 'desc' }];
        case 'rating':
          return [{ ratingAvg: 'desc' }];
        default:
          return [{ createdAt: 'desc' }];
      }
    })();

    const [total, products] = await prisma.$transaction([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        include: productInclude,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({
      success: true,
      data: products,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  }),
);

catalogRouter.get(
  '/products/suggest',
  asyncHandler(async (req, res) => {
    const term = String(req.query.q ?? '').trim();
    if (term.length < 2) return res.json({ success: true, data: { products: [], categories: [], brands: [] } });
    const [products, categories, brands] = await prisma.$transaction([
      prisma.product.findMany({
        where: { isActive: true, name: { contains: term, mode: 'insensitive' } },
        select: { id: true, name: true, slug: true },
        take: 6,
      }),
      prisma.category.findMany({
        where: { name: { contains: term, mode: 'insensitive' } },
        select: { id: true, name: true, slug: true },
        take: 4,
      }),
      prisma.brand.findMany({
        where: { name: { contains: term, mode: 'insensitive' } },
        select: { id: true, name: true, slug: true },
        take: 4,
      }),
    ]);
    res.json({ success: true, data: { products, categories, brands } });
  }),
);

catalogRouter.get(
  '/products/:slug',
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findFirst({
      where: { slug: req.params.slug },
      include: {
        ...productInclude,
        variants: true,
        batches: true,
        reviews: {
          where: { status: 'APPROVED' },
          include: { user: { include: { customerProfile: true } } },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });
    if (!product) throw ApiError.notFound('Product not found');
    res.json({ success: true, data: product });
  }),
);

catalogRouter.get(
  '/products/:slug/related',
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findFirst({ where: { slug: req.params.slug } });
    if (!product) throw ApiError.notFound('Product not found');
    const related = await prisma.product.findMany({
      where: { isActive: true, categoryId: product.categoryId, id: { not: product.id } },
      include: productInclude,
      take: 8,
    });
    res.json({ success: true, data: related });
  }),
);

catalogRouter.get(
  '/home',
  asyncHandler(async (_req, res) => {
    const [featured, bestSelling, newArrivals, categories] = await prisma.$transaction([
      prisma.product.findMany({ where: { isActive: true }, include: productInclude, orderBy: { ratingAvg: 'desc' }, take: 8 }),
      prisma.product.findMany({ where: { isActive: true }, include: productInclude, orderBy: { soldCount: 'desc' }, take: 8 }),
      prisma.product.findMany({ where: { isActive: true }, include: productInclude, orderBy: { createdAt: 'desc' }, take: 8 }),
      prisma.category.findMany({ where: { parentId: null }, include: { children: true }, orderBy: { name: 'asc' } }),
    ]);
    res.json({ success: true, data: { featured, bestSelling, newArrivals, categories } });
  }),
);

// ---------------- Admin / Seller writes ----------------

catalogRouter.post(
  '/upload',
  authenticate,
  authorize('ADMIN', 'SELLER'),
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw ApiError.badRequest('File is required');
    res.status(201).json({ success: true, data: { url: publicUrl(req.file.filename) } });
  }),
);

catalogRouter.post(
  '/categories',
  authenticate,
  authorize('ADMIN'),
  validateBody(categorySchema),
  asyncHandler(async (req, res) => {
    const { name, slug, icon, image, parentId } = req.body;
    const category = await prisma.category.create({
      data: { name, slug: slug ?? slugify(name), icon, image, parentId: parentId ?? null },
    });
    res.status(201).json({ success: true, data: category });
  }),
);

catalogRouter.put(
  '/categories/:id',
  authenticate,
  authorize('ADMIN'),
  validateBody(categorySchema),
  asyncHandler(async (req, res) => {
    const { name, slug, icon, image, parentId } = req.body;
    const category = await prisma.category.update({
      where: { id: req.params.id },
      data: { name, slug: slug ?? slugify(name), icon, image, parentId: parentId ?? null },
    });
    res.json({ success: true, data: category });
  }),
);

catalogRouter.delete(
  '/categories/:id',
  authenticate,
  authorize('ADMIN'),
  asyncHandler(async (req, res) => {
    const count = await prisma.product.count({ where: { categoryId: req.params.id } });
    if (count > 0) throw ApiError.conflict('Cannot delete a category that has products');
    await prisma.category.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Category deleted' });
  }),
);

catalogRouter.post(
  '/brands',
  authenticate,
  authorize('ADMIN'),
  validateBody(brandSchema),
  asyncHandler(async (req, res) => {
    const { name, slug, logo } = req.body;
    const brand = await prisma.brand.create({ data: { name, slug: slug ?? slugify(name), logo } });
    res.status(201).json({ success: true, data: brand });
  }),
);

catalogRouter.put(
  '/brands/:id',
  authenticate,
  authorize('ADMIN'),
  validateBody(brandSchema),
  asyncHandler(async (req, res) => {
    const { name, slug, logo } = req.body;
    const brand = await prisma.brand.update({
      where: { id: req.params.id },
      data: { name, slug: slug ?? slugify(name), logo },
    });
    res.json({ success: true, data: brand });
  }),
);

catalogRouter.delete(
  '/brands/:id',
  authenticate,
  authorize('ADMIN'),
  asyncHandler(async (req, res) => {
    await prisma.brand.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Brand deleted' });
  }),
);

catalogRouter.post(
  '/products',
  authenticate,
  authorize('ADMIN', 'SELLER'),
  validateBody(productSchema),
  asyncHandler(async (req, res) => {
    const data = req.body;
    if (req.user!.role === 'SELLER') {
      const seller = await prisma.sellerProfile.findUnique({ where: { userId: req.user!.id } });
      if (!seller?.isApproved) throw ApiError.forbidden('Seller account is not approved yet');
      data.sellerId = seller.id;
    }
    const product = await prisma.product.create({
      data: {
        name: data.name,
        slug: data.slug ?? `${slugify(data.name)}-${Date.now().toString(36)}`,
        brandId: data.brandId ?? null,
        categoryId: data.categoryId,
        sellerId: data.sellerId ?? null,
        description: data.description,
        shortDescription: data.shortDescription,
        specifications: (data.specifications ?? {}) as never,
        composition: data.composition ?? null,
        suitableAnimals: data.suitableAnimals,
        usageInfo: data.usageInfo ?? null,
        storageInfo: data.storageInfo ?? null,
        shelfLife: data.shelfLife ?? null,
        price: data.price,
        discountPrice: data.discountPrice ?? null,
        taxPercent: data.taxPercent,
        requiresPrescription: data.requiresPrescription,
        isActive: data.isActive,
        inventory: { create: { quantity: data.stock, lowStockAt: data.lowStockAt } },
        images: { create: data.images.map((url: string, i: number) => ({ url, position: i })) },
      },
      include: productInclude,
    });
    res.status(201).json({ success: true, data: product });
  }),
);

catalogRouter.put(
  '/products/:id',
  authenticate,
  authorize('ADMIN', 'SELLER'),
  validateBody(productSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!existing) throw ApiError.notFound('Product not found');
    if (req.user!.role === 'SELLER') {
      const seller = await prisma.sellerProfile.findUnique({ where: { userId: req.user!.id } });
      if (existing.sellerId !== seller?.id) throw ApiError.forbidden('You can only edit your own products');
    }
    const data = req.body;
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: {
        name: data.name,
        slug: data.slug ?? existing.slug,
        brandId: data.brandId ?? null,
        categoryId: data.categoryId,
        description: data.description,
        shortDescription: data.shortDescription,
        specifications: (data.specifications ?? {}) as never,
        composition: data.composition ?? null,
        suitableAnimals: data.suitableAnimals,
        usageInfo: data.usageInfo ?? null,
        storageInfo: data.storageInfo ?? null,
        shelfLife: data.shelfLife ?? null,
        price: data.price,
        discountPrice: data.discountPrice ?? null,
        taxPercent: data.taxPercent,
        requiresPrescription: data.requiresPrescription,
        isActive: data.isActive,
        inventory: { update: { quantity: data.stock, lowStockAt: data.lowStockAt } },
      },
      include: productInclude,
    });
    res.json({ success: true, data: product });
  }),
);

catalogRouter.delete(
  '/products/:id',
  authenticate,
  authorize('ADMIN', 'SELLER'),
  asyncHandler(async (req, res) => {
    const existing = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!existing) throw ApiError.notFound('Product not found');
    if (req.user!.role === 'SELLER') {
      const seller = await prisma.sellerProfile.findUnique({ where: { userId: req.user!.id } });
      if (existing.sellerId !== seller?.id) throw ApiError.forbidden('You can only delete your own products');
    }
    await prisma.product.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Product deleted' });
  }),
);