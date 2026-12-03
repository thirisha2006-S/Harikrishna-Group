import { prisma } from './prisma.js';

interface AuditInput {
  userId?: string | null;
  action: string;
  entity?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  ip?: string | null;
}

export const AuditLog = {
  async record(input: AuditInput): Promise<void> {
    try {
      await prisma.auditLog.create({
        data: {
          userId: input.userId ?? null,
          action: input.action,
          entity: input.entity ?? null,
          entityId: input.entityId ?? null,
          metadata: (input.metadata ?? undefined) as never,
          ip: input.ip ?? null,
        },
      });
    } catch (err) {
      // Audit logging must never break the primary operation.
      console.error('Audit log failed', err);
    }
  },
};