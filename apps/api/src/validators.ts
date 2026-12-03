import { z } from 'zod';

const password = z.string().min(8, 'Password must be at least 8 characters').max(72);

export const registerSchema = z.object({
  email: z.string().email(),
  phone: z.string().min(10, 'Phone must be at least 10 digits').max(15).optional(),
  password,
  role: z.enum(['CUSTOMER', 'SELLER']).default('CUSTOMER'),
  firstName: z.string().min(1).max(60),
  lastName: z.string().min(1).max(60),
  shopName: z.string().max(120).optional(),
  gstin: z.string().max(20).optional(),
  referralCode: z.string().max(20).optional(),
});

export const loginSchema = z.object({
  identifier: z.string().min(3, 'Email or phone is required'),
  password,
});

export const otpRequestSchema = z.object({
  phone: z.string().min(10).max(15).optional(),
  email: z.string().email().optional(),
  purpose: z.enum(['LOGIN', 'RESET_PASSWORD', 'VERIFY_PHONE', 'VERIFY_EMAIL']),
});

export const otpVerifySchema = z.object({
  phone: z.string().min(10).max(15).optional(),
  email: z.string().email().optional(),
  code: z.string().length(6, 'OTP must be 6 digits'),
  purpose: z.enum(['LOGIN', 'RESET_PASSWORD', 'VERIFY_PHONE', 'VERIFY_EMAIL']),
});

export const forgotPasswordSchema = z.object({
  identifier: z.string().min(3),
});

export const resetPasswordSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  newPassword: password,
});

export const updateProfileSchema = z.object({
  firstName: z.string().min(1).max(60).optional(),
  lastName: z.string().min(1).max(60).optional(),
  gender: z.string().max(20).optional(),
  dob: z.string().datetime().optional(),
});

export const addressSchema = z.object({
  label: z.string().max(30).default('Home'),
  fullName: z.string().min(1).max(80),
  phone: z.string().min(10).max(15),
  line1: z.string().min(1).max(120),
  line2: z.string().max(120).optional(),
  city: z.string().min(1).max(60),
  state: z.string().min(1).max(60),
  postalCode: z.string().min(6).max(10),
  country: z.string().max(60).default('India'),
  isDefault: z.boolean().default(false),
});

export const categorySchema = z.object({
  name: z.string().min(1).max(80),
  slug: z.string().min(1).max(100).optional(),
  icon: z.string().max(40).optional(),
  image: z.string().max(300).optional(),
  parentId: z.string().optional().nullable(),
});

export const brandSchema = z.object({
  name: z.string().min(1).max(80),
  slug: z.string().min(1).max(100).optional(),
  logo: z.string().max(300).optional(),
});

export const productSchema = z.object({
  name: z.string().min(1).max(160),
  slug: z.string().max(180).optional(),
  brandId: z.string().optional().nullable(),
  categoryId: z.string().min(1),
  sellerId: z.string().optional().nullable(),
  description: z.string().min(1),
  shortDescription: z.string().min(1).max(300),
  specifications: z.record(z.unknown()).optional(),
  composition: z.string().optional().nullable(),
  suitableAnimals: z.array(z.string()).default([]),
  usageInfo: z.string().optional().nullable(),
  storageInfo: z.string().optional().nullable(),
  shelfLife: z.string().optional().nullable(),
  price: z.coerce.number().positive(),
  discountPrice: z.coerce.number().positive().optional().nullable(),
  taxPercent: z.coerce.number().min(0).max(100).default(0),
  requiresPrescription: z.boolean().default(false),
  isActive: z.boolean().default(true),
  stock: z.coerce.number().int().min(0).default(0),
  lowStockAt: z.coerce.number().int().min(0).default(5),
  images: z.array(z.string().max(300)).default([]),
});

export const cartItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(100).default(1),
});

export const couponSchema = z.object({
  code: z.string().min(2).max(30),
  type: z.enum(['PERCENTAGE', 'FIXED']),
  value: z.coerce.number().positive(),
  minOrderValue: z.coerce.number().min(0).default(0),
  maxDiscount: z.coerce.number().positive().optional().nullable(),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  startsAt: z.string().datetime().optional().nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const reviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().max(120).optional(),
  body: z.string().min(1).max(2000),
  images: z.array(z.string().max(300)).default([]),
});

export const checkoutSchema = z.object({
  addressId: z.string().min(1),
  deliveryOption: z.enum(['STANDARD', 'EXPRESS']).default('STANDARD'),
  paymentMethod: z.enum(['UPI', 'RAZORPAY', 'CARD', 'NETBANKING', 'COD']),
  couponCode: z.string().max(30).optional().nullable(),
  prescriptionDocumentUrl: z.string().max(300).optional().nullable(),
});

export const orderStatusSchema = z.object({
  status: z.enum([
    'ORDER_PLACED',
    'PAYMENT_CONFIRMED',
    'PROCESSING',
    'PRESCRIPTION_VERIFICATION_PENDING',
    'PRESCRIPTION_APPROVED',
    'PACKED',
    'SHIPPED',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'CANCELLED',
    'REFUND_INITIATED',
  ]),
});

export const prescriptionDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  professionalId: z.string().max(60).optional(),
  notes: z.string().max(500).optional(),
  rejectionReason: z.string().max(300).optional(),
});

export const returnRequestSchema = z.object({
  reason: z.string().min(1).max(1000),
  images: z.array(z.string().max(300)).default([]),
});