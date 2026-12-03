const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

const ACCESS_KEY = 'hkg_access_token';
const REFRESH_KEY = 'hkg_refresh_token';

export const tokenStore = {
  getAccess: () => (typeof window !== 'undefined' ? localStorage.getItem(ACCESS_KEY) : null),
  getRefresh: () => (typeof window !== 'undefined' ? localStorage.getItem(REFRESH_KEY) : null),
  set: (access: string, refresh?: string) => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(ACCESS_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear: () => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  auth?: boolean;
  headers?: Record<string, string>;
  raw?: boolean;
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, headers = {}, raw = false } = opts;
  const finalHeaders: Record<string, string> = { ...headers };
  let payload: BodyInit | undefined;

  if (body !== undefined) {
    if (body instanceof FormData) {
      payload = body;
    } else {
      finalHeaders['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
  }
  if (auth) {
    const token = tokenStore.getAccess();
    if (token) finalHeaders.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: finalHeaders,
    body: payload,
  });

  if (raw) return res as unknown as T;

  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new ApiError(res.status, data.message || 'Request failed', data.details);
  }
  return data as T;
}

export interface AuthResponse {
  success: boolean;
  data: {
    user: { id: string; email: string; role: string };
    accessToken: string;
    refreshToken: string;
  };
}

export const api = {
  request,
  // Auth
  login: (identifier: string, password: string) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: { identifier, password }, auth: false }),
  register: (body: Record<string, unknown>) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body, auth: false }),
  me: () => request<{ success: boolean; data: import('./types').User }>('/auth/me'),
  refresh: (refreshToken: string) =>
    request<{ success: boolean; data: { accessToken: string; refreshToken: string } }>('/auth/refresh', {
      method: 'POST',
      body: { refreshToken },
      auth: false,
    }),
  requestOtp: (body: Record<string, unknown>) =>
    request('/auth/otp/request', { method: 'POST', body, auth: false }),
  verifyOtp: (body: Record<string, unknown>) =>
    request('/auth/otp/verify', { method: 'POST', body, auth: false }),
  forgotPassword: (identifier: string) =>
    request('/auth/forgot-password', { method: 'POST', body: { identifier }, auth: false }),
  resetPassword: (body: Record<string, unknown>) =>
    request('/auth/reset-password', { method: 'POST', body, auth: false }),
  updateProfile: (body: Record<string, unknown>) =>
    request('/auth/profile', { method: 'PUT', body }),

  // Catalog
  home: () => request<{ success: boolean; data: { featured: import('./types').Product[]; bestSelling: import('./types').Product[]; newArrivals: import('./types').Product[]; categories: import('./types').Category[] } }>('/catalog/home', { auth: false }),
  categories: () => request<{ success: boolean; data: import('./types').Category[] }>('/catalog/categories', { auth: false }),
  brands: () => request<{ success: boolean; data: import('./types').Brand[] }>('/catalog/brands', { auth: false }),
  products: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return request<{ success: boolean; data: import('./types').Product[]; meta: { total: number; page: number; limit: number; totalPages: number } }>(
      `/catalog/products?${qs.toString()}`,
      { auth: false },
    );
  },
  suggest: (q: string) =>
    request<{ success: boolean; data: { products: { id: string; name: string; slug: string }[]; categories: { id: string; name: string; slug: string }[]; brands: { id: string; name: string; slug: string }[] } }>(
      `/catalog/products/suggest?q=${encodeURIComponent(q)}`,
      { auth: false },
    ),
  product: (slug: string) => request<{ success: boolean; data: import('./types').Product }>(`/catalog/products/${slug}`, { auth: false }),
  related: (slug: string) => request<{ success: boolean; data: import('./types').Product[] }>(`/catalog/products/${slug}/related`, { auth: false }),
  upload: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<{ success: boolean; data: { url: string } }>('/catalog/upload', { method: 'POST', body: fd });
  },

  // Cart
  cart: () => request<{ success: boolean; data: import('./types').Cart }>('/cart'),
  addToCart: (productId: string, quantity = 1) =>
    request<{ success: boolean; data: import('./types').Cart }>('/cart/items', { method: 'POST', body: { productId, quantity } }),
  updateCartItem: (productId: string, quantity: number) =>
    request<{ success: boolean; data: import('./types').Cart }>(`/cart/items/${productId}`, { method: 'PUT', body: { quantity } }),
  removeCartItem: (productId: string) =>
    request<{ success: boolean; data: import('./types').Cart }>(`/cart/items/${productId}`, { method: 'DELETE' }),
  applyCoupon: (code: string) =>
    request<{ success: boolean; data: import('./types').Cart }>('/cart/coupon', { method: 'POST', body: { code } }),
  removeCoupon: () => request<{ success: boolean; data: import('./types').Cart }>('/cart/coupon', { method: 'DELETE' }),
  clearCart: () => request<{ success: boolean; data: import('./types').Cart }>('/cart', { method: 'DELETE' }),

  // Wishlist
  wishlist: () => request<{ success: boolean; data: import('./types').WishlistItem[] }>('/wishlist'),
  addToWishlist: (productId: string) =>
    request<{ success: boolean; data: import('./types').WishlistItem[] }>('/wishlist/items', { method: 'POST', body: { productId } }),
  removeFromWishlist: (productId: string) =>
    request<{ success: boolean; data: import('./types').WishlistItem[] }>(`/wishlist/items/${productId}`, { method: 'DELETE' }),

  // Addresses
  addresses: () => request<{ success: boolean; data: import('./types').Address[] }>('/addresses'),
  createAddress: (body: Record<string, unknown>) => request('/addresses', { method: 'POST', body }),
  updateAddress: (id: string, body: Record<string, unknown>) => request(`/addresses/${id}`, { method: 'PUT', body }),
  deleteAddress: (id: string) => request(`/addresses/${id}`, { method: 'DELETE' }),

  // Orders
  orders: () => request<{ success: boolean; data: import('./types').Order[] }>('/orders'),
  order: (id: string) => request<{ success: boolean; data: import('./types').Order }>(`/orders/${id}`),
  checkout: (body: Record<string, unknown>) => request<{ success: boolean; data: { order: { id: string; orderNumber: string; status: string; grandTotal: number }; payment: unknown; razorpayOrder: { id: string; amount: number; currency: string } | null; requiresPrescription: boolean } }>('/orders', { method: 'POST', body }),
  cancelOrder: (id: string) => request(`/orders/${id}/cancel`, { method: 'POST' }),
  returnOrder: (id: string, body: Record<string, unknown>) => request(`/orders/${id}/return`, { method: 'POST', body }),
  reorder: (id: string) => request(`/orders/${id}/reorder`, { method: 'POST' }),
  uploadPrescription: (orderId: string, documentUrl: string) =>
    request(`/prescriptions/${orderId}`, { method: 'POST', body: { documentUrl } }),
  invoiceUrl: (id: string) => `${API_URL}/orders/${id}/invoice`,

  // Payments
  verifyPayment: (body: Record<string, unknown>) => request('/payments/verify', { method: 'POST', body }),

  // Reviews
  productReviews: (productId: string) => request<{ success: boolean; data: import('./types').Review[] }>(`/reviews/product/${productId}`, { auth: false }),
  createReview: (body: Record<string, unknown>) => request('/reviews', { method: 'POST', body }),

  // Notifications
  notifications: () => request<{ success: boolean; data: import('./types').Notification[] }>('/notifications'),
  markNotificationRead: (id: string) => request(`/notifications/${id}/read`, { method: 'POST' }),
  markAllRead: () => request('/notifications/read-all', { method: 'POST' }),

  // Admin
  adminDashboard: () => request<{ success: boolean; data: import('./types').DashboardData }>('/admin/dashboard'),
  adminOrders: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<{ success: boolean; data: import('./types').Order[] }>(`/admin/orders?${qs}`);
  },
  adminUpdateOrderStatus: (id: string, status: string) => request(`/admin/orders/${id}/status`, { method: 'PUT', body: { status } }),
  adminCustomers: () => request<{ success: boolean; data: import('./types').User[] }>('/admin/customers'),
  adminBlockCustomer: (id: string, blocked: boolean) => request(`/admin/customers/${id}/block`, { method: 'PUT', body: { blocked } }),
  adminInventory: () => request<{ success: boolean; data: (import('./types').Inventory & { product: import('./types').Product })[] }>('/admin/inventory'),
  adminUpdateInventory: (productId: string, body: Record<string, number>) => request(`/admin/inventory/${productId}`, { method: 'PUT', body }),
  adminCoupons: () => request<{ success: boolean; data: Record<string, unknown>[] }>('/admin/coupons'),
  adminCreateCoupon: (body: Record<string, unknown>) => request('/admin/coupons', { method: 'POST', body }),
  adminDeleteCoupon: (id: string) => request(`/admin/coupons/${id}`, { method: 'DELETE' }),
  adminSellers: () => request<{ success: boolean; data: Record<string, unknown>[] }>('/admin/sellers'),
  adminApproveSeller: (id: string, approved: boolean) => request(`/admin/sellers/${id}/approve`, { method: 'PUT', body: { approved } }),
  adminSalesReport: (period: string) => request<{ success: boolean; data: { totalSales: number; totalOrders: number; topProducts: { name: string; qty: number; revenue: number }[] } }>(`/admin/reports/sales?period=${period}`),
  adminExportUrl: (type: string) => `${API_URL}/admin/reports/export?type=${type}`,
  adminPrescriptions: (status?: string) => request<{ success: boolean; data: Record<string, unknown>[] }>(`/prescriptions${status ? `?status=${status}` : ''}`),
  prescriptions: (status?: string) => request<{ success: boolean; data: Record<string, unknown>[] }>(`/prescriptions${status ? `?status=${status}` : ''}`),
  verifyPrescription: (id: string, body: Record<string, unknown>) => request(`/prescriptions/${id}/verify`, { method: 'POST', body }),

  // Seller
  sellerDashboard: () => request<{ success: boolean; data: Record<string, unknown> }>('/seller/dashboard'),
  sellerProducts: () => request<{ success: boolean; data: import('./types').Product[] }>('/seller/products'),
  sellerOrders: () => request<{ success: boolean; data: Record<string, unknown>[] }>('/seller/orders'),

  // Admin product/category/brand management
  createProduct: (body: Record<string, unknown>) => request('/catalog/products', { method: 'POST', body }),
  updateProduct: (id: string, body: Record<string, unknown>) => request(`/catalog/products/${id}`, { method: 'PUT', body }),
  deleteProduct: (id: string) => request(`/catalog/products/${id}`, { method: 'DELETE' }),
  createCategory: (body: Record<string, unknown>) => request('/catalog/categories', { method: 'POST', body }),
  updateCategory: (id: string, body: Record<string, unknown>) => request(`/catalog/categories/${id}`, { method: 'PUT', body }),
  deleteCategory: (id: string) => request(`/catalog/categories/${id}`, { method: 'DELETE' }),
  createBrand: (body: Record<string, unknown>) => request('/catalog/brands', { method: 'POST', body }),
  updateBrand: (id: string, body: Record<string, unknown>) => request(`/catalog/brands/${id}`, { method: 'PUT', body }),
  deleteBrand: (id: string) => request(`/catalog/brands/${id}`, { method: 'DELETE' }),

  // Growth / engagement
  referral: () => request<{ success: boolean; data: { code: string | null; referredCount: number } }>('/growth/referral'),
  loyalty: () => request<{ success: boolean; data: { points: number } }>('/growth/loyalty'),
  flocks: () => request<{ success: boolean; data: import('./types').FlockProfile[] }>('/growth/flock'),
  createFlock: (body: Record<string, unknown>) => request('/growth/flock', { method: 'POST', body }),
  deleteFlock: (id: string) => request(`/growth/flock/${id}`, { method: 'DELETE' }),
  prices: () => request<{ success: boolean; data: import('./types').PricePoint[] }>('/growth/prices', { auth: false }),
  community: () => request<{ success: boolean; data: import('./types').CommunityPost[] }>('/growth/community'),
  createPost: (body: Record<string, unknown>) => request('/growth/community', { method: 'POST', body }),
  likePost: (id: string) => request(`/growth/community/${id}/like`, { method: 'POST' }),

  // Doctor chat
  doctorSessions: () => request<{ success: boolean; data: import('./types').DoctorSession[] }>('/doctor/sessions'),
  createDoctorSession: (body: Record<string, unknown>) => request<{ success: boolean; data: import('./types').DoctorSession }>('/doctor/sessions', { method: 'POST', body }),
  doctorMessages: (id: string) => request<{ success: boolean; data: import('./types').DoctorMessage[] }>(`/doctor/sessions/${id}/messages`),
  sendDoctorMessage: (id: string, content: string) =>
    request<{ success: boolean; data: { userMessage: import('./types').DoctorMessage; doctorMessage: import('./types').DoctorMessage } }>(
      `/doctor/sessions/${id}/messages`,
      { method: 'POST', body: { content } },
    ),
};

export function downloadInvoice(id: string) {
  const url = api.invoiceUrl(id);
  const token = tokenStore.getAccess();
  fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
    .then((r) => r.blob())
    .then((blob) => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `invoice-${id}.pdf`;
      link.click();
      URL.revokeObjectURL(link.href);
    });
}

export function downloadReport(type: string) {
  const url = api.adminExportUrl(type);
  const token = tokenStore.getAccess();
  fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
    .then((r) => r.blob())
    .then((blob) => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${type}-report.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
    });
}