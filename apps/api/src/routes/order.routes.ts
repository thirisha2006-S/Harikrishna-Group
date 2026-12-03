import { Router } from 'express';
import type { PaymentMethod, Coupon } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { checkoutSchema, returnRequestSchema } from '../validators.js';
import { generateOrderNumber, round2 } from '../utils/helpers.js';
import { computeTotals, effectivePrice, lineTotal, type PricedLine } from '../lib/pricing.js';
import { buildCartResponse, getOrCreateCart, isCouponUsable } from './cart.routes.js';
import { createRazorpayOrder, isRazorpayConfigured } from '../lib/payments.js';
import { notify } from '../lib/notify.js';
import { generateInvoicePdf } from '../lib/invoice.js';

export const orderRouter = Router();
orderRouter.use(authenticate);

const ONLINE_METHODS: PaymentMethod[] = ['UPI', 'RAZORPAY', 'CARD', 'NETBANKING'];

orderRouter.post(
  '/',
  validateBody(checkoutSchema),
  asyncHandler(async (req, res) => {
    const { addressId, deliveryOption, paymentMethod, couponCode, prescriptionDocumentUrl } = req.body;
    const userId = req.user!.id;

    const address = await prisma.address.findFirst({ where: { id: addressId, userId } });
    if (!address) throw ApiError.notFound('Delivery address not found');

    const cart = await getOrCreateCart(userId);
    const rawItems = await prisma.cartItem.findMany({
      where: { cartId: cart.id },
      include: { product: { include: { inventory: true, brand: true } } },
    });
    if (rawItems.length === 0) throw ApiError.badRequest('Your cart is empty');

    // Stock validation
    for (const it of rawItems) {
      const available = it.product.inventory?.quantity ?? 0;
      if (available < it.quantity) {
        throw ApiError.badRequest(`Insufficient stock for ${it.product.name}. Only ${available} left.`);
      }
    }

    const requiresPrescription = rawItems.some((it) => it.product.requiresPrescription);
    if (requiresPrescription && !prescriptionDocumentUrl) {
      throw ApiError.badRequest('A valid prescription is required for the products in your cart');
    }

    const priced: PricedLine[] = rawItems.map((it) => {
      const unit = effectivePrice(Number(it.product.price), it.product.discountPrice ? Number(it.product.discountPrice) : null);
      return {
        productId: it.productId,
        quantity: it.quantity,
        unitPrice: unit,
        taxPercent: Number(it.product.taxPercent),
        lineTotal: lineTotal(unit, it.quantity),
      };
    });
    const subtotal = round2(priced.reduce((s, l) => s + l.lineTotal, 0));

    let coupon: Coupon | null = null;
    if (couponCode) {
      coupon = await prisma.coupon.findUnique({ where: { code: couponCode.toUpperCase() } });
      if (!coupon || !isCouponUsable(coupon, subtotal)) {
        throw ApiError.badRequest('Coupon is not applicable');
      }
    }

    const totals = computeTotals(priced, coupon, deliveryOption);
    const orderNumber = generateOrderNumber();

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          orderNumber,
          userId,
          status: requiresPrescription ? 'PRESCRIPTION_VERIFICATION_PENDING' : 'ORDER_PLACED',
          addressSnapshot: {
            fullName: address.fullName,
            phone: address.phone,
            line1: address.line1,
            line2: address.line2,
            city: address.city,
            state: address.state,
            postalCode: address.postalCode,
            country: address.country,
            label: address.label,
          },
          subtotal: totals.subtotal,
          discountTotal: totals.discountTotal,
          deliveryCharge: totals.deliveryCharge,
          taxTotal: totals.taxTotal,
          grandTotal: totals.grandTotal,
          couponId: coupon?.id ?? null,
          deliveryOption,
          items: {
            create: rawItems.map((it) => {
              const unit = effectivePrice(Number(it.product.price), it.product.discountPrice ? Number(it.product.discountPrice) : null);
              const line = lineTotal(unit, it.quantity);
              return {
                productId: it.productId,
                productName: it.product.name,
                brandName: it.product.brand?.name ?? null,
                unitPrice: unit,
                quantity: it.quantity,
                taxPercent: Number(it.product.taxPercent),
                lineTotal: line,
                sellerId: it.product.sellerId ?? null,
              };
            }),
          },
        },
        include: { items: true },
      });

      // Decrement inventory + record movement
      for (const it of rawItems) {
        await tx.inventory.update({
          where: { productId: it.productId },
          data: { quantity: { decrement: it.quantity } },
        });
        const inv = await tx.inventory.findUnique({ where: { productId: it.productId } });
        if (inv) {
          await tx.stockMovement.create({
            data: { inventoryId: inv.id, type: 'SALE', quantity: -it.quantity, note: `Order ${orderNumber}` },
          });
        }
        await tx.product.update({ where: { id: it.productId }, data: { soldCount: { increment: it.quantity } } });
      }

      // Coupon usage
      if (coupon) {
        await tx.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } });
      }

      // Prescription record
      if (requiresPrescription && prescriptionDocumentUrl) {
        await tx.prescription.create({
          data: { orderId: created.id, documentUrl: prescriptionDocumentUrl, status: 'PENDING' },
        });
      }

      // Clear cart
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({ where: { id: cart.id }, data: { couponId: null } });

      return created;
    });

    // Loyalty points: 1 point per ₹100 spent
    const earnedPoints = Math.floor(totals.grandTotal / 100);
    await prisma.customerProfile.upsert({
      where: { userId },
      update: { loyaltyPoints: { increment: earnedPoints } },
      create: { userId, firstName: '', lastName: '', loyaltyPoints: earnedPoints },
    });

    // Referral reward: on the new customer's first order, reward the referrer
    const firstOrder = (await prisma.order.count({ where: { userId } })) === 1;
    if (firstOrder) {
      const me = await prisma.user.findUnique({ where: { id: userId } });
      if (me?.referredBy) {
        const referrer = await prisma.user.findUnique({ where: { id: me.referredBy } });
        if (referrer) {
          await prisma.coupon.create({
            data: {
              code: `REF-${Date.now().toString(36).toUpperCase()}`,
              type: 'FIXED',
              value: 100,
              minOrderValue: 500,
              isActive: true,
            },
          });
          await notify({
            userId: referrer.id,
            title: 'Referral reward earned!',
            body: 'A new farmer joined using your referral code. A ₹100 coupon has been added to your account.',
            channels: ['IN_APP', 'EMAIL'],
            emailTo: referrer.email,
          });
        }
      }
    }

    // Payment setup
    let payment = null;
    let razorpayOrder: { id: string; amount: number; currency: string } | null = null;
    const amountPaise = Math.round(totals.grandTotal * 100);

    if (paymentMethod === 'COD') {
      payment = await prisma.payment.create({
        data: { orderId: order.id, method: 'COD', status: 'PENDING', amount: totals.grandTotal },
      });
    } else {
      if (!isRazorpayConfigured()) {
        // Graceful fallback so the flow is testable without keys: mark as failed-pending.
        payment = await prisma.payment.create({
          data: { orderId: order.id, method: paymentMethod, status: 'PENDING', amount: totals.grandTotal },
        });
      } else {
        razorpayOrder = await createRazorpayOrder(amountPaise, orderNumber);
        payment = await prisma.payment.create({
          data: {
            orderId: order.id,
            method: paymentMethod,
            status: 'PENDING',
            amount: totals.grandTotal,
            razorpayOrderId: razorpayOrder.id,
          },
        });
      }
    }

    await notify({
      userId,
      title: 'Order placed',
      body: `Your order ${orderNumber} has been placed. Total: Rs.${totals.grandTotal.toFixed(2)}.`,
      channels: ['IN_APP', 'EMAIL'],
      emailTo: req.user!.email,
      meta: { orderId: order.id },
    });

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: {
        order: { id: order.id, orderNumber: order.orderNumber, status: order.status, grandTotal: totals.grandTotal },
        payment: payment ? { id: payment.id, method: payment.method, status: payment.status } : null,
        razorpayOrder,
        requiresPrescription,
      },
    });
  }),
);

orderRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const status = req.query.status ? String(req.query.status) : undefined;
    const orders = await prisma.order.findMany({
      where: { userId: req.user!.id, ...(status ? { status: status as never } : {}) },
      include: { items: true, payments: true, prescription: true, shipment: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: orders });
  }),
);

orderRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: {
        items: true,
        payments: true,
        prescription: true,
        shipment: true,
        returnRequest: true,
        refund: true,
      },
    });
    if (!order) throw ApiError.notFound('Order not found');
    res.json({ success: true, data: order });
  }),
);

orderRouter.post(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({ where: { id: req.params.id, userId: req.user!.id } });
    if (!order) throw ApiError.notFound('Order not found');
    const cancellable = ['ORDER_PLACED', 'PAYMENT_CONFIRMED', 'PROCESSING', 'PRESCRIPTION_VERIFICATION_PENDING'];
    if (!cancellable.includes(order.status)) {
      throw ApiError.badRequest('This order cannot be cancelled at its current stage');
    }
    const updated = await prisma.$transaction(async (tx) => {
      const items = await tx.orderItem.findMany({ where: { orderId: order.id } });
      for (const it of items) {
        await tx.inventory.update({ where: { productId: it.productId }, data: { quantity: { increment: it.quantity } } });
        const inv = await tx.inventory.findUnique({ where: { productId: it.productId } });
        if (inv) {
          await tx.stockMovement.create({ data: { inventoryId: inv.id, type: 'RETURN', quantity: it.quantity, note: `Cancel ${order.orderNumber}` } });
        }
      }
      return tx.order.update({ where: { id: order.id }, data: { status: 'CANCELLED' } });
    });
    res.json({ success: true, data: updated });
  }),
);

orderRouter.post(
  '/:id/return',
  validateBody(returnRequestSchema),
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({ where: { id: req.params.id, userId: req.user!.id } });
    if (!order) throw ApiError.notFound('Order not found');
    if (order.status !== 'DELIVERED') throw ApiError.badRequest('Returns can only be requested after delivery');
    const { reason, images } = req.body;
    const existing = await prisma.return.findUnique({ where: { orderId: order.id } });
    if (existing) throw ApiError.conflict('A return request already exists for this order');
    const ret = await prisma.return.create({ data: { orderId: order.id, reason, images } });
    res.status(201).json({ success: true, data: ret });
  }),
);

orderRouter.get(
  '/:id/invoice',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: { items: true, user: { include: { customerProfile: true } } },
    });
    if (!order) throw ApiError.notFound('Order not found');
    const pdf = await generateInvoicePdf({
      order,
      items: order.items,
      customer: {
        email: order.user.email,
        firstName: order.user.customerProfile?.firstName,
        lastName: order.user.customerProfile?.lastName,
      },
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="invoice-${order.orderNumber}.pdf"`);
    res.send(pdf);
  }),
);

orderRouter.post(
  '/:id/reorder',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: { items: true },
    });
    if (!order) throw ApiError.notFound('Order not found');
    for (const it of order.items) {
      const product = await prisma.product.findUnique({ where: { id: it.productId }, include: { inventory: true } });
      if (!product || !product.isActive || (product.inventory?.quantity ?? 0) < it.quantity) continue;
      await prisma.cartItem.upsert({
        where: { cartId_productId: { cartId: (await getOrCreateCart(req.user!.id)).id, productId: it.productId } },
        update: { quantity: it.quantity },
        create: { cartId: (await getOrCreateCart(req.user!.id)).id, productId: it.productId, quantity: it.quantity },
      });
    }
    res.json({ success: true, data: await buildCartResponse(req.user!.id) });
  }),
);