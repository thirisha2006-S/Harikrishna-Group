import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { prescriptionDecisionSchema } from '../validators.js';
import { z } from 'zod';
import { notify } from '../lib/notify.js';
import { AuditLog } from '../lib/audit.js';

export const prescriptionRouter = Router();

const uploadSchema = z.object({ documentUrl: z.string().min(1).max(300) });

// Customer uploads a prescription for their order
prescriptionRouter.post(
  '/:orderId',
  authenticate,
  validateBody(uploadSchema),
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({
      where: { id: req.params.orderId, userId: req.user!.id },
      include: { items: { include: { product: true } } },
    });
    if (!order) throw ApiError.notFound('Order not found');
    const needsPrescription = order.items.some((it) => it.product.requiresPrescription);
    if (!needsPrescription) throw ApiError.badRequest('This order does not require a prescription');

    const { documentUrl } = req.body;
    const prescription = await prisma.prescription.upsert({
      where: { orderId: order.id },
      update: { documentUrl, status: 'PENDING', uploadedAt: new Date() },
      create: { orderId: order.id, documentUrl, status: 'PENDING' },
    });
    await prisma.order.update({ where: { id: order.id }, data: { status: 'PRESCRIPTION_VERIFICATION_PENDING' } });

    await notify({
      userId: req.user!.id,
      title: 'Prescription received',
      body: `We received the prescription for order ${order.orderNumber}. It is pending verification.`,
      channels: ['IN_APP', 'EMAIL'],
      emailTo: req.user!.email,
    });

    res.status(201).json({ success: true, data: prescription });
  }),
);

// Admin lists prescriptions
prescriptionRouter.get(
  '/',
  authenticate,
  authorize('ADMIN'),
  asyncHandler(async (req, res) => {
    const status = req.query.status ? String(req.query.status) : undefined;
    const prescriptions = await prisma.prescription.findMany({
      where: status ? { status: status as never } : {},
      include: { order: { include: { user: { include: { customerProfile: true } } } }, verification: true },
      orderBy: { uploadedAt: 'desc' },
    });
    res.json({ success: true, data: prescriptions });
  }),
);

// Admin verifies (approve/reject)
prescriptionRouter.post(
  '/:id/verify',
  authenticate,
  authorize('ADMIN'),
  validateBody(prescriptionDecisionSchema),
  asyncHandler(async (req, res) => {
    const { decision, professionalId, notes, rejectionReason } = req.body;
    const prescription = await prisma.prescription.findUnique({
      where: { id: req.params.id },
      include: { order: true },
    });
    if (!prescription) throw ApiError.notFound('Prescription not found');

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.prescription.update({
        where: { id: prescription.id },
        data: {
          status: decision,
          verifiedAt: new Date(),
          verifiedBy: req.user!.id,
          rejectionReason: decision === 'REJECTED' ? rejectionReason ?? 'Rejected by reviewer' : null,
        },
      });
      await tx.prescriptionVerification.create({
        data: {
          prescriptionId: prescription.id,
          verifiedBy: req.user!.id,
          professionalId: professionalId ?? null,
          decision,
          notes: notes ?? null,
        },
      });

      if (decision === 'APPROVED') {
        // Advance order to processing (payment may be captured or COD).
        await tx.order.update({ where: { id: prescription.orderId }, data: { status: 'PROCESSING' } });
      } else {
        // Rejection blocks fulfillment; keep the order in verification-pending state
        // but flag it. Customer must re-upload a valid prescription.
        await tx.order.update({ where: { id: prescription.orderId }, data: { status: 'PRESCRIPTION_VERIFICATION_PENDING' } });
      }
      return updated;
    });

    await AuditLog.record({
      userId: req.user!.id,
      action: `PRESCRIPTION_${decision}`,
      entity: 'Prescription',
      entityId: prescription.id,
      ip: req.ip,
    });

    await notify({
      userId: prescription.order.userId,
      title: `Prescription ${decision.toLowerCase()}`,
      body:
        decision === 'APPROVED'
          ? `The prescription for order ${prescription.order.orderNumber} was approved.`
          : `The prescription for order ${prescription.order.orderNumber} was rejected: ${rejectionReason ?? 'see notes'}.`,
      channels: ['IN_APP', 'EMAIL'],
    });

    res.json({ success: true, data: result });
  }),
);