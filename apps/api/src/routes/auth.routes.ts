import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../lib/jwt.js';
import { createOtp, verifyOtp } from '../lib/otp.js';
import { notify } from '../lib/notify.js';
import { generateReferralCode } from '../utils/helpers.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import {
  registerSchema,
  loginSchema,
  otpRequestSchema,
  otpVerifySchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from '../validators.js';

export const authRouter = Router();

function issueTokens(userId: string, role: 'CUSTOMER' | 'ADMIN' | 'SELLER', email: string) {
  const accessToken = signAccessToken({ sub: userId, role, email });
  const refreshToken = signRefreshToken({ sub: userId });
  return { accessToken, refreshToken };
}

authRouter.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { email, phone, password, role, firstName, lastName, shopName, gstin, referralCode: refCode } = req.body;

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, ...(phone ? [{ phone }] : [])] },
    });
    if (existing) throw ApiError.conflict('An account with this email or phone already exists');

    let referredBy: string | null = null;
    if (refCode) {
      const referrer = await prisma.user.findUnique({ where: { referralCode: refCode.toUpperCase() } });
      if (referrer && referrer.id) referredBy = referrer.id;
    }

    const passwordHash = await hashPassword(password);
    const referralCode = generateReferralCode(firstName);
    const user = await prisma.user.create({
      data: {
        email,
        phone: phone ?? null,
        passwordHash,
        role,
        referralCode,
        referredBy,
        customerProfile:
          role === 'CUSTOMER'
            ? { create: { firstName, lastName } }
            : undefined,
        sellerProfile:
          role === 'SELLER'
            ? { create: { shopName: shopName ?? `${firstName} ${lastName}`, gstin: gstin ?? null } }
            : undefined,
      },
    });

    await notify({
      userId: user.id,
      title: 'Welcome to Harikrishna Group',
      body: `Hi ${firstName}, your ${role.toLowerCase()} account is ready.`,
      channels: ['IN_APP', 'EMAIL'],
      emailTo: email,
    });

    const tokens = issueTokens(user.id, user.role, user.email);
    res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: { user: { id: user.id, email: user.email, role: user.role }, ...tokens },
    });
  }),
);

authRouter.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { identifier, password } = req.body;
    const user = await prisma.user.findFirst({
      where: { OR: [{ email: identifier }, { phone: identifier }] },
    });
    if (!user) throw ApiError.unauthorized('Invalid credentials');
    if (user.isBlocked) throw ApiError.forbidden('Your account has been blocked. Contact support.');
    if (!user.isActive) throw ApiError.forbidden('Your account is inactive.');

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) throw ApiError.unauthorized('Invalid credentials');

    const tokens = issueTokens(user.id, user.role, user.email);
    res.json({
      success: true,
      message: 'Login successful',
      data: { user: { id: user.id, email: user.email, role: user.role }, ...tokens },
    });
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body as { refreshToken?: string };
    if (!refreshToken) throw ApiError.badRequest('refreshToken is required');
    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw ApiError.unauthorized('Invalid refresh token');
    }
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.isBlocked) throw ApiError.unauthorized('User not found or blocked');
    const tokens = issueTokens(user.id, user.role, user.email);
    res.json({ success: true, data: tokens });
  }),
);

authRouter.post(
  '/logout',
  authenticate,
  asyncHandler(async (_req, res) => {
    // Stateless JWT: client discards tokens. Endpoint kept for symmetry/audit.
    res.json({ success: true, message: 'Logged out' });
  }),
);

authRouter.post(
  '/otp/request',
  validateBody(otpRequestSchema),
  asyncHandler(async (req, res) => {
    const { phone, email, purpose } = req.body;
    if (!phone && !email) throw ApiError.badRequest('phone or email is required');
    const code = await createOtp({ phone, email }, purpose);
    // In production the code is delivered via SMS/email; here we also return it
    // in development so the flow is testable without a provider configured.
    const response: Record<string, unknown> = {
      success: true,
      message: `OTP sent via ${phone ? 'SMS' : 'email'}`,
      expiresInMinutes: 10,
    };
    if (process.env.NODE_ENV !== 'production') response.devCode = code;
    res.json(response);
  }),
);

authRouter.post(
  '/otp/verify',
  validateBody(otpVerifySchema),
  asyncHandler(async (req, res) => {
    const { phone, email, code, purpose } = req.body;
    const ok = await verifyOtp({ phone, email }, code, purpose);
    if (!ok) throw ApiError.badRequest('Invalid or expired OTP');

    if (purpose === 'LOGIN') {
      const user = await prisma.user.findFirst({ where: { OR: [{ phone }, { email }] } });
      if (!user) throw ApiError.notFound('No account found for this phone/email');
      if (user.isBlocked) throw ApiError.forbidden('Account blocked');
      if (phone) await prisma.user.update({ where: { id: user.id }, data: { phoneVerified: true } });
      const tokens = issueTokens(user.id, user.role, user.email);
      return res.json({ success: true, message: 'OTP verified', data: { user: { id: user.id, email: user.email, role: user.role }, ...tokens } });
    }

    if (purpose === 'VERIFY_PHONE' || purpose === 'VERIFY_EMAIL') {
      return res.json({ success: true, message: 'Contact verified' });
    }

    res.json({ success: true, message: 'OTP verified' });
  }),
);

authRouter.post(
  '/forgot-password',
  validateBody(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    const { identifier } = req.body;
    const user = await prisma.user.findFirst({ where: { OR: [{ email: identifier }, { phone: identifier }] } });
    // Always respond success to avoid account enumeration.
    if (user) {
      const code = await createOtp({ userId: user.id, email: user.email }, 'RESET_PASSWORD');
      if (process.env.NODE_ENV !== 'production') {
        return res.json({ success: true, message: 'If the account exists, an OTP has been sent', devCode: code });
      }
    }
    res.json({ success: true, message: 'If the account exists, an OTP has been sent' });
  }),
);

authRouter.post(
  '/reset-password',
  validateBody(resetPasswordSchema),
  asyncHandler(async (req, res) => {
    const { email, code, newPassword } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw ApiError.badRequest('Invalid reset request');
    const ok = await verifyOtp({ userId: user.id, email }, code, 'RESET_PASSWORD');
    if (!ok) throw ApiError.badRequest('Invalid or expired OTP');
    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    res.json({ success: true, message: 'Password has been reset' });
  }),
);

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { customerProfile: true, sellerProfile: true },
    });
    if (!user) throw ApiError.notFound('User not found');
    const { passwordHash: _ph, ...safe } = user;
    res.json({ success: true, data: safe });
  }),
);

authRouter.put(
  '/profile',
  authenticate,
  validateBody(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const data = req.body as Record<string, unknown>;
    if (data.dob) data.dob = new Date(data.dob as string);
    const profile = await prisma.customerProfile.upsert({
      where: { userId: req.user!.id },
      update: data as never,
      create: { userId: req.user!.id, firstName: (data.firstName as string) ?? '', lastName: (data.lastName as string) ?? '', ...(data as object) },
    });
    res.json({ success: true, data: profile });
  }),
);