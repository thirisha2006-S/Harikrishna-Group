export type Role = 'CUSTOMER' | 'ADMIN' | 'SELLER';

export interface User {
  id: string;
  email: string;
  phone?: string | null;
  role: Role;
  isActive: boolean;
  isBlocked: boolean;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  customerProfile?: CustomerProfile | null;
  sellerProfile?: SellerProfile | null;
}

export interface CustomerProfile {
  id: string;
  firstName: string;
  lastName: string;
  gender?: string | null;
  dob?: string | null;
}

export interface SellerProfile {
  id: string;
  shopName: string;
  isApproved: boolean;
  commissionPct: number;
}

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon?: string | null;
  image?: string | null;
  parentId?: string | null;
  children?: Category[];
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  logo?: string | null;
}

export interface ProductImage {
  id: string;
  url: string;
  alt?: string | null;
  position: number;
}

export interface Inventory {
  id: string;
  productId: string;
  quantity: number;
  lowStockAt: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  brandId?: string | null;
  brand?: Brand | null;
  categoryId: string;
  category?: Category;
  description: string;
  shortDescription: string;
  specifications?: Record<string, unknown> | null;
  composition?: string | null;
  suitableAnimals: string[];
  usageInfo?: string | null;
  storageInfo?: string | null;
  shelfLife?: string | null;
  price: number;
  discountPrice?: number | null;
  taxPercent: number;
  requiresPrescription: boolean;
  isActive: boolean;
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  images: ProductImage[];
  inventory?: Inventory | null;
  variants?: ProductVariant[];
  reviews?: Review[];
}

export interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
}

export interface Review {
  id: string;
  rating: number;
  title?: string | null;
  body: string;
  images: string[];
  isVerifiedPurchase: boolean;
  createdAt: string;
  user?: { customerProfile?: CustomerProfile | null; email?: string };
}

export interface CartItem {
  id: string;
  productId: string;
  name: string;
  slug: string;
  image: string | null;
  price: number;
  originalPrice: number;
  taxPercent: number;
  quantity: number;
  lineTotal: number;
  inStock: boolean;
  requiresPrescription: boolean;
}

export interface CartTotals {
  subtotal: number;
  discountTotal: number;
  deliveryCharge: number;
  taxTotal: number;
  grandTotal: number;
}

export interface Cart {
  cartId: string;
  coupon: { code: string; type: string; value: number } | null;
  items: CartItem[];
  totals: CartTotals;
  count: number;
}

export interface WishlistItem {
  id: string;
  productId: string;
  name: string;
  slug: string;
  image: string | null;
  price: number;
  discountPrice: number | null;
  ratingAvg: number;
  inStock: boolean;
}

export type OrderStatus =
  | 'ORDER_PLACED'
  | 'PAYMENT_CONFIRMED'
  | 'PROCESSING'
  | 'PRESCRIPTION_VERIFICATION_PENDING'
  | 'PRESCRIPTION_APPROVED'
  | 'PACKED'
  | 'SHIPPED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUND_INITIATED';

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  brandName?: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  subtotal: number;
  discountTotal: number;
  deliveryCharge: number;
  taxTotal: number;
  grandTotal: number;
  deliveryOption: string;
  items: OrderItem[];
  payments?: Payment[];
  prescription?: Prescription | null;
  shipment?: Shipment | null;
  user?: { email: string; customerProfile?: CustomerProfile | null };
  createdAt: string;
}

export interface Payment {
  id: string;
  method: string;
  status: string;
  amount: number;
}

export interface Prescription {
  id: string;
  documentUrl: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  uploadedAt: string;
}

export interface Shipment {
  id: string;
  carrier?: string | null;
  trackingNumber?: string | null;
  status: string;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface DashboardData {
  totalSales: number;
  totalOrders: number;
  totalCustomers: number;
  totalProducts: number;
  lowStock: { productId: string; name: string; quantity: number }[];
  pendingOrders: number;
  pendingPrescriptions: number;
  todaySales: number;
  todayOrders: number;
  recentOrders: Order[];
  recentTransactions: unknown[];
}
export interface FlockProfile {
  id: string;
  name: string;
  birdType: string;
  breed?: string | null;
  size: number;
  ageWeeks?: number | null;
  notes?: string | null;
  createdAt: string;
}

export interface PricePoint {
  id: string;
  category: string;
  location: string;
  price: number;
  unit: string;
  recordedAt: string;
}

export interface CommunityPost {
  id: string;
  title: string;
  body: string;
  images: string[];
  likes: number;
  createdAt: string;
  user?: { email?: string; customerProfile?: CustomerProfile | null };
}

export interface DoctorSession {
  id: string;
  subject: string | null;
  createdAt: string;
  updatedAt: string;
  lastMessage: string | null;
}

export interface DoctorMessage {
  id: string;
  sessionId: string;
  sender: string;
  content: string;
  createdAt: string;
}
