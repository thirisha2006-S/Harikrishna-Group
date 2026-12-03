import { prisma } from './prisma.js';
import { env } from '../config/env.js';

function generateNumericCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += Math.floor(Math.random() * 10).toString();
  }
  return code;
}

export interface OtpTarget {
  userId?: string;
  phone?: string;
  email?: string;
}

export async function createOtp(target: OtpTarget, purpose: string): Promise<string> {
  const code = generateNumericCode();
  const expiresAt = new Date(Date.now() + env.otpExpiresMinutes * 60 * 1000);
  await prisma.otpCode.create({
    data: {
      userId: target.userId ?? null,
      phone: target.phone ?? null,
      email: target.email ?? null,
      code,
      purpose,
      expiresAt,
    },
  });
  return code;
}

export async function verifyOtp(
  target: OtpTarget,
  code: string,
  purpose: string,
): Promise<boolean> {
  const now = new Date();
  const record = await prisma.otpCode.findFirst({
    where: {
      ...(target.userId ? { userId: target.userId } : {}),
      ...(target.phone ? { phone: target.phone } : {}),
      ...(target.email ? { email: target.email } : {}),
      purpose,
      consumed: false,
      expiresAt: { gt: now },
    },
    orderBy: { createdAt: 'desc' },
  });
  if (!record || record.code !== code) return false;
  await prisma.otpCode.update({ where: { id: record.id }, data: { consumed: true } });
  return true;
}