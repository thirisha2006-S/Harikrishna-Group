import { Router, raw } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyRazorpaySignature, verifyWebhookSignature } from '../lib/payments.js';
import { notify } from '../lib/notify.js';

export const paymentRouter = Router();

/**
 * Client-side verification after Razorpay checkout. The signature is verified
 * server-side against the stored Razorpay order; a payment is only marked
 * CAPTURED when the signature is valid.
 */
paymentRouter.post(
  '/verify',
  authenticate,
  asyncHandler(async (req, res) => {
    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body as {
      orderId?: string;
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
      razorpaySignature?: string;
    };
    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      throw ApiError.badRequest('Missing payment verification fields');
    }
    const order = await prisma.order.findFirst({ where: { id: orderId, userId: req.user!.id } });
    if (!order) throw ApiError.notFound('Order not found');

    const payment = await prisma.payment.findFirst({ where: { orderId, razorpayOrderId } });
    if (!payment) throw ApiError.notFound('Payment not found for this order');

    const valid = verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
    if (!valid) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED', failureReason: 'Signature verification failed' } });
      throw ApiError.badRequest('Payment verification failed');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'CAPTURED', razorpayPaymentId, razorpaySignature },
      });
      // Only advance the order if it is not awaiting prescription verification.
      if (order.status !== 'PRESCRIPTION_VERIFICATION_PENDING') {
        await tx.order.update({ where: { id: orderId }, data: { status: 'PAYMENT_CONFIRMED' } });
      }
      return p;
    });

    await notify({
      userId: req.user!.id,
      title: 'Payment successful',
      body: `Payment for order ${order.orderNumber} was successful.`,
      channels: ['IN_APP', 'EMAIL'],
      emailTo: req.user!.email,
    });

    res.json({ success: true, message: 'Payment verified', data: { paymentId: updated.id, status: updated.status } });
  }),
);

/** Razorpay webhook (raw body) for server-to-server confirmation. */
paymentRouter.post(
  '/webhook',
  raw({ type: 'application/json' }),
  asyncHandler(async (req, res) => {
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
    if (!signature || typeof signature !== 'string' || !verifyWebhookSignature(rawBody, signature)) {
      return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
    }
    const event = JSON.parse(rawBody) as {
      event: string;
      payload?: { payment?: { entity?: { id: string; order_id?: string } } };
    };

    if (event.event === 'payment.captured' && event.payload?.payment?.entity) {
      const entity = event.payload.payment.entity;
      if (entity.order_id) {
        await prisma.payment.updateMany({
          where: { razorpayOrderId: entity.order_id },
          data: { status: 'CAPTURED', razorpayPaymentId: entity.id },
        });
      }
    }
    if (event.event === 'payment.failed' && event.payload?.payment?.entity) {
      const entity = event.payload.payment.entity;
      if (entity.order_id) {
        await prisma.payment.updateMany({
          where: { razorpayOrderId: entity.order_id },
          data: { status: 'FAILED' },
        });
      }
    }
    res.json({ success: true });
  }),
);