import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { couponSchema, orderStatusSchema } from '../validators.js';
import { AuditLog } from '../lib/audit.js';
import { toCsv } from '../lib/csv.js';
import { notify } from '../lib/notify.js';

export const adminRouter = Router();
adminRouter.use(authenticate, authorize('ADMIN'));

adminRouter.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const [salesAgg, orderCount, customerCount, productCount, lowStock, pendingOrders, pendingPrescriptions, recentOrders, recentTransactions] =
      await prisma.$transaction([
        prisma.order.aggregate({ _sum: { grandTotal: true } }),
        prisma.order.count(),
        prisma.user.count({ where: { role: 'CUSTOMER' } }),
        prisma.product.count(),
        prisma.inventory.findMany({ where: { quantity: { lte: 5 } }, include: { product: true }, take: 10 }),
        prisma.order.count({ where: { status: { in: ['ORDER_PLACED', 'PROCESSING', 'PAYMENT_CONFIRMED'] } } }),
        prisma.prescription.count({ where: { status: 'PENDING' } }),
        prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 8, include: { user: true } }),
        prisma.payment.findMany({ orderBy: { createdAt: 'desc' }, take: 8, include: { order: true } }),
      ]);

    const todaySales = await prisma.order.aggregate({
      where: { createdAt: { gte: startOfToday } },
      _sum: { grandTotal: true },
      _count: true,
    });

    res.json({
      success: true,
      data: {
        totalSales: Number(salesAgg._sum.grandTotal ?? 0),
        totalOrders: orderCount,
        totalCustomers: customerCount,
        totalProducts: productCount,
        lowStock: lowStock.map((i) => ({ productId: i.productId, name: i.product.name, quantity: i.quantity })),
        pendingOrders,
        pendingPrescriptions,
        todaySales: Number(todaySales._sum.grandTotal ?? 0),
        todayOrders: todaySales._count,
        recentOrders,
        recentTransactions,
      },
    });
  }),
);

// ---------------- Orders ----------------
adminRouter.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const status = req.query.status ? String(req.query.status) : undefined;
    const search = req.query.search ? String(req.query.search) : undefined;
    const orders = await prisma.order.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(search
          ? { OR: [{ orderNumber: { contains: search, mode: 'insensitive' } }, { user: { email: { contains: search, mode: 'insensitive' } } }] }
          : {}),
      },
      include: { user: { include: { customerProfile: true } }, items: true, payments: true, prescription: true, shipment: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json({ success: true, data: orders });
  }),
);

adminRouter.put(
  '/orders/:id/status',
  validateBody(orderStatusSchema),
  asyncHandler(async (req, res) => {
    const { status } = req.body;
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) throw ApiError.notFound('Order not found');
    const updated = await prisma.order.update({ where: { id: order.id }, data: { status } });
    await AuditLog.record({ userId: req.user!.id, action: 'ORDER_STATUS_UPDATE', entity: 'Order', entityId: order.id, metadata: { status }, ip: req.ip });
    await notify({
      userId: order.userId,
      title: 'Order status updated',
      body: `Order ${order.orderNumber} is now ${status}.`,
      channels: ['IN_APP', 'EMAIL'],
    });
    res.json({ success: true, data: updated });
  }),
);

// ---------------- Customers ----------------
adminRouter.get(
  '/customers',
  asyncHandler(async (_req, res) => {
    const customers = await prisma.user.findMany({
      where: { role: 'CUSTOMER' },
      include: { customerProfile: true, _count: { select: { orders: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: customers });
  }),
);

adminRouter.put(
  '/customers/:id/block',
  asyncHandler(async (req, res) => {
    const blocked = Boolean((req.body as { blocked?: boolean }).blocked);
    const user = await prisma.user.update({ where: { id: req.params.id }, data: { isBlocked: blocked } });
    await AuditLog.record({ userId: req.user!.id, action: blocked ? 'CUSTOMER_BLOCK' : 'CUSTOMER_UNBLOCK', entity: 'User', entityId: user.id, ip: req.ip });
    res.json({ success: true, data: { id: user.id, isBlocked: user.isBlocked } });
  }),
);

// ---------------- Inventory ----------------
adminRouter.get(
  '/inventory',
  asyncHandler(async (_req, res) => {
    const inventory = await prisma.inventory.findMany({
      include: { product: true, batches: true },
      orderBy: { quantity: 'asc' },
    });
    res.json({ success: true, data: inventory });
  }),
);

adminRouter.put(
  '/inventory/:productId',
  asyncHandler(async (req, res) => {
    const { quantity, lowStockAt } = req.body as { quantity?: number; lowStockAt?: number };
    const data: Record<string, number> = {};
    if (typeof quantity === 'number') data.quantity = quantity;
    if (typeof lowStockAt === 'number') data.lowStockAt = lowStockAt;
    const inv = await prisma.inventory.update({ where: { productId: req.params.productId }, data });
    await prisma.stockMovement.create({ data: { inventoryId: inv.id, type: 'ADJUSTMENT', quantity: (quantity ?? 0), note: 'Admin adjustment' } });
    await AuditLog.record({ userId: req.user!.id, action: 'INVENTORY_UPDATE', entity: 'Inventory', entityId: inv.id, ip: req.ip });
    res.json({ success: true, data: inv });
  }),
);

adminRouter.post(
  '/batches',
  asyncHandler(async (req, res) => {
    const { productId, batchNumber, quantity, expiryDate, costPrice } = req.body as {
      productId: string; batchNumber: string; quantity: number; expiryDate?: string; costPrice?: number;
    };
    const inv = await prisma.inventory.findUnique({ where: { productId } });
    if (!inv) throw ApiError.notFound('Inventory for product not found');
    const batch = await prisma.$transaction(async (tx) => {
      const b = await tx.productBatch.create({
        data: { productId, inventoryId: inv.id, batchNumber, quantity, expiryDate: expiryDate ? new Date(expiryDate) : null, costPrice: costPrice ?? null },
      });
      await tx.inventory.update({ where: { id: inv.id }, data: { quantity: { increment: quantity } } });
      await tx.stockMovement.create({ data: { inventoryId: inv.id, type: 'PURCHASE', quantity, note: `Batch ${batchNumber}` } });
      return b;
    });
    res.status(201).json({ success: true, data: batch });
  }),
);

// ---------------- Coupons ----------------
adminRouter.get(
  '/coupons',
  asyncHandler(async (_req, res) => {
    const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ success: true, data: coupons });
  }),
);

adminRouter.post(
  '/coupons',
  validateBody(couponSchema),
  asyncHandler(async (req, res) => {
    const data = req.body;
    const coupon = await prisma.coupon.create({
      data: {
        code: data.code.toUpperCase(),
        type: data.type,
        value: data.value,
        minOrderValue: data.minOrderValue,
        maxDiscount: data.maxDiscount ?? null,
        usageLimit: data.usageLimit ?? null,
        startsAt: data.startsAt ? new Date(data.startsAt) : null,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        isActive: data.isActive,
      },
    });
    await AuditLog.record({ userId: req.user!.id, action: 'COUPON_CREATE', entity: 'Coupon', entityId: coupon.id, ip: req.ip });
    res.status(201).json({ success: true, data: coupon });
  }),
);

adminRouter.put(
  '/coupons/:id',
  validateBody(couponSchema),
  asyncHandler(async (req, res) => {
    const data = req.body;
    const coupon = await prisma.coupon.update({
      where: { id: req.params.id },
      data: {
        code: data.code.toUpperCase(),
        type: data.type,
        value: data.value,
        minOrderValue: data.minOrderValue,
        maxDiscount: data.maxDiscount ?? null,
        usageLimit: data.usageLimit ?? null,
        startsAt: data.startsAt ? new Date(data.startsAt) : null,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        isActive: data.isActive,
      },
    });
    res.json({ success: true, data: coupon });
  }),
);

adminRouter.delete(
  '/coupons/:id',
  asyncHandler(async (req, res) => {
    await prisma.coupon.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Coupon deleted' });
  }),
);

// ---------------- Sellers ----------------
adminRouter.get(
  '/sellers',
  asyncHandler(async (_req, res) => {
    const sellers = await prisma.sellerProfile.findMany({ include: { user: true }, orderBy: { createdAt: 'desc' } });
    res.json({ success: true, data: sellers });
  }),
);

adminRouter.put(
  '/sellers/:id/approve',
  asyncHandler(async (req, res) => {
    const approved = Boolean((req.body as { approved?: boolean }).approved);
    const seller = await prisma.sellerProfile.update({ where: { id: req.params.id }, data: { isApproved: approved } });
    await AuditLog.record({ userId: req.user!.id, action: approved ? 'SELLER_APPROVE' : 'SELLER_REJECT', entity: 'SellerProfile', entityId: seller.id, ip: req.ip });
    res.json({ success: true, data: seller });
  }),
);

// ---------------- Reports ----------------
function periodRange(period: string): { from: Date; to: Date } {
  const now = new Date();
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (period === 'daily') return { from: new Date(now.getFullYear(), now.getMonth(), now.getDate()), to };
  if (period === 'monthly') return { from: new Date(now.getFullYear(), now.getMonth(), 1), to };
  if (period === 'yearly') return { from: new Date(now.getFullYear(), 0, 1), to };
  return { from: new Date(0), to };
}

adminRouter.get(
  '/reports/sales',
  asyncHandler(async (req, res) => {
    const period = String(req.query.period ?? 'monthly');
    const { from, to } = periodRange(period);
    const orders = await prisma.order.findMany({
      where: { createdAt: { gte: from, lt: to }, status: { not: 'CANCELLED' } },
      include: { items: true },
    });
    const totalSales = orders.reduce((s, o) => s + Number(o.grandTotal), 0);
    const totalOrders = orders.length;
    const productMap = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const o of orders) {
      for (const it of o.items) {
        const cur = productMap.get(it.productId) ?? { name: it.productName, qty: 0, revenue: 0 };
        cur.qty += it.quantity;
        cur.revenue += Number(it.lineTotal);
        productMap.set(it.productId, cur);
      }
    }
    const topProducts = [...productMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10);
    res.json({ success: true, data: { period, from, to, totalSales, totalOrders, topProducts } });
  }),
);

adminRouter.get(
  '/reports/export',
  asyncHandler(async (req, res) => {
    const type = String(req.query.type ?? 'orders');
    let rows: Record<string, unknown>[] = [];
    if (type === 'orders') {
      const orders = await prisma.order.findMany({ include: { user: true }, orderBy: { createdAt: 'desc' } });
      rows = orders.map((o) => ({
        orderNumber: o.orderNumber,
        email: o.user.email,
        status: o.status,
        subtotal: Number(o.subtotal),
        discount: Number(o.discountTotal),
        delivery: Number(o.deliveryCharge),
        tax: Number(o.taxTotal),
        grandTotal: Number(o.grandTotal),
        createdAt: o.createdAt.toISOString(),
      }));
    } else if (type === 'products') {
      const products = await prisma.product.findMany({ include: { brand: true, category: true, inventory: true } });
      rows = products.map((p) => ({
        name: p.name,
        brand: p.brand?.name ?? '',
        category: p.category.name,
        price: Number(p.price),
        discountPrice: p.discountPrice ? Number(p.discountPrice) : '',
        stock: p.inventory?.quantity ?? 0,
        sold: p.soldCount,
        rating: Number(p.ratingAvg),
        requiresPrescription: p.requiresPrescription,
      }));
    } else if (type === 'inventory') {
      const inv = await prisma.inventory.findMany({ include: { product: true } });
      rows = inv.map((i) => ({ product: i.product.name, quantity: i.quantity, lowStockAt: i.lowStockAt }));
    } else if (type === 'customers') {
      const users = await prisma.user.findMany({ where: { role: 'CUSTOMER' }, include: { customerProfile: true, _count: { select: { orders: true } } } });
      rows = users.map((u) => ({
        name: `${u.customerProfile?.firstName ?? ''} ${u.customerProfile?.lastName ?? ''}`.trim(),
        email: u.email,
        phone: u.phone ?? '',
        orders: u._count.orders,
        blocked: u.isBlocked,
        createdAt: u.createdAt.toISOString(),
      }));
    }
    const csv = toCsv(rows);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${type}-report.csv"`);
    res.send(csv);
  }),
);