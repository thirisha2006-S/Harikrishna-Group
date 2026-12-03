# Harikrishna Group — Animal Care Marketplace

A production-oriented, full-stack **veterinary e-commerce marketplace** inspired by Amazon & Flipkart. Customers browse, search, compare and buy veterinary medicines, animal-health supplements and pet/farm care products for **cattle, goats, sheep, dogs, cats and poultry**. Includes a secure **admin dashboard**, an optional **multi-vendor seller** mode, **Razorpay** payments, and a mandatory **prescription-verification workflow** for restricted veterinary medicines.

> ⚠️ **Prescription-only products can never bypass verification.** Orders containing restricted products are held in `PRESCRIPTION_VERIFICATION_PENDING` and cannot be fulfilled until an authorised reviewer approves the uploaded prescription.

---

## Tech Stack

| Layer     | Technology |
|-----------|------------|
| Frontend  | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, lucide-react |
| Backend   | Node.js, Express, TypeScript, Zod validation, JWT auth, RBAC |
| Database  | PostgreSQL 16 via Prisma ORM |
| Payments  | Razorpay (server-side signature verification + webhooks) |
| Storage   | Local secure uploads (`apps/api/uploads`) — swap for S3/GCS in production |
| Notifications | Email (Nodemailer), in-app, optional SMS/WhatsApp (Twilio) |
| Dev DB    | Docker Compose |

---

## Project Structure

```
.
├── docker-compose.yml          # PostgreSQL 16
├── .env.example                # all configuration
├── apps/
│   ├── api/                    # Express REST API
│   │   ├── prisma/
│   │   │   ├── schema.prisma   # full data model
│   │   │   └── seed.ts         # realistic seed data
│   │   └── src/
│   │       ├── routes/         # auth, catalog, cart, orders, payments, admin, seller...
│   │       ├── lib/            # jwt, password, otp, payments, invoice, notify, pricing
│   │       ├── middleware/     # auth/RBAC, validation, errors, uploads
│   │       └── server.ts
│   └── web/                    # Next.js storefront + dashboards
│       └── src/
│           ├── app/            # pages (customer, /admin/*, /seller)
│           ├── components/     # Header, ProductCard, SearchBar, ...
│           ├── context/        # Auth, Store (cart/wishlist), Toast
│           └── lib/            # typed API client
└── docs/                       # deployment & testing guides
```

---

## Quick Start

### 1. Start PostgreSQL
```bash
docker compose up -d
```

### 2. Backend
```bash
cd apps/api
cp ../..//.env.example .env      # or create .env (see below)
npm install
npx prisma generate
npx prisma db push                # create schema
npm run seed                      # load demo data
npm run dev                       # http://localhost:4000/api
```

`apps/api/.env` (minimal):
```env
DATABASE_URL="postgresql://hkg:hkg_password@localhost:5432/hkg_marketplace?schema=public"
API_PORT=4000
JWT_ACCESS_SECRET="dev-access-secret"
JWT_REFRESH_SECRET="dev-refresh-secret"
# Optional: Razorpay (leave blank to use COD only)
RAZORPAY_KEY_ID=""
RAZORPAY_KEY_SECRET=""
```

### 3. Frontend
```bash
cd apps/web
cp ../../.env.example .env.local
npm install
npm run dev                       # http://localhost:3000
```

Open **http://localhost:3000**.

### Demo accounts (from seed)
| Role     | Email              | Password      |
|----------|--------------------|---------------|
| Admin    | admin@hkg.in       | Admin@123     |
| Customer | customer@hkg.in    | Customer@123  |
| Seller   | seller@hkg.in      | Seller@123    |

---

## Features

### Customer
- Registration, email/phone + password login, **mobile OTP login**, forgot/reset password, profile & saved addresses.
- Homepage with banners, categories, featured / best-selling / new-arrival sections.
- 12 categories + subcategories, product listing with **filters** (animal, category, brand, price, rating, availability) and **sorting** (price, popularity, newest, rating).
- Product details: image gallery, specs, composition, usage, storage, shelf-life, reviews, related products, quantity, add-to-cart, buy-now.
- **Advanced search** with live suggestions and recent-search history.
- Persistent cart with coupon codes, subtotal / delivery / tax / grand-total calculation.
- Wishlist (move to cart).
- Full checkout: address, delivery option, coupon, payment method, order summary.
- **Razorpay** (UPI / cards / netbanking) with server-side verification; **COD**.
- Order history, tracking timeline, cancel, returns/refunds, invoice PDF, reorder.
- Reviews with verified-purchase badges, notifications (in-app + email).

### Growth & Engagement
- **Referral program**: every user gets a unique code; share `register?ref=CODE`; referrer earns a ₹100 coupon when the new farmer places their first order.
- **Loyalty points**: earn 1 point per ₹100 spent, tracked on the account.
- **My Flocks**: save flock profiles (type, breed, size, age, notes) for tailored care.
- **Live Price Board**: today's egg & feed rates (public, on the homepage).
- **Farmer Community**: post tips/questions, like others' posts.
- **Coop Kit Builder**: one-tap bundles (layer / broiler / vaccination) added straight to the cart.
- **Multi-language** (English / తెలుగు / हिंदी) toggle and **voice search** (Web Speech API).

### Admin (`/admin`)
- Dashboard: sales, orders, customers, products, low-stock, pending orders & prescriptions, recent transactions.
- Product & category & brand management (create/edit/delete, images, stock, Rx flag, activate/deactivate).
- Order management with status updates, customer management (block/unblock), inventory & batches, coupons, seller approvals.
- **Prescription verification** (approve/reject with professional ID + notes).
- Reports: daily/monthly/yearly sales, top products, CSV exports; PDF invoices.

### Seller (`/seller`, optional multi-vendor)
- Seller registration + admin approval gate, dashboard with sales, commission & earnings, product/order listings.

---

## Security & Compliance
- bcrypt password hashing, JWT access + refresh tokens, role-based access control on every protected route.
- Zod input validation, Helmet, CORS, centralised error handling.
- **Razorpay signature verification** (timing-safe HMAC) — payments are only marked captured after server verification; webhooks verified with HMAC.
- Card credentials are **never** stored — all card data flows through Razorpay.
- Prescription access restricted; verification recorded with reviewer + professional ID; audit log for admin actions.
- Account enumeration avoided on password reset.

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) and [`docs/TESTING.md`](docs/TESTING.md).

---

## API Overview
Base URL: `http://localhost:4000/api`

| Area | Endpoints |
|------|-----------|
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/otp/request`, `/auth/otp/verify`, `/auth/forgot-password`, `/auth/reset-password`, `GET /auth/me` |
| Catalog | `GET /catalog/home`, `/catalog/categories`, `/catalog/brands`, `/catalog/products`, `/catalog/products/suggest`, `/catalog/products/:slug`, `/catalog/products/:slug/related` |
| Cart | `GET /cart`, `POST /cart/items`, `PUT /cart/items/:productId`, `DELETE /cart/items/:productId`, `POST/DELETE /cart/coupon` |
| Wishlist | `GET /wishlist`, `POST /wishlist/items`, `DELETE /wishlist/items/:productId` |
| Orders | `POST /orders` (checkout), `GET /orders`, `GET /orders/:id`, `POST /orders/:id/cancel`, `/return`, `/reorder`, `GET /orders/:id/invoice` |
| Payments | `POST /payments/verify`, `POST /payments/webhook` |
| Prescriptions | `POST /prescriptions/:orderId`, `GET /prescriptions`, `POST /prescriptions/:id/verify` |
| Reviews | `GET /reviews/product/:productId`, `POST /reviews` |
| Admin | `/admin/dashboard`, `/admin/orders`, `/admin/customers`, `/admin/inventory`, `/admin/coupons`, `/admin/sellers`, `/admin/reports/*` |
| Seller | `/seller/dashboard`, `/seller/products`, `/seller/orders` |
| Growth | `GET /growth/referral`, `/growth/loyalty`, `/growth/flock`, `POST /growth/flock`, `DELETE /growth/flock/:id`, `GET /growth/prices` (public), `GET /growth/community`, `POST /growth/community`, `POST /growth/community/:id/like` |

---

## Notes
- Seed data is for development/testing only (127 demo products across 10 categories: 120-product Poultry & Hen Care catalogue plus retained prescription/medicine/vaccine/testing items). Replace with real catalogue data before production. Product images use local files for the retained items and `picsum.photos` placeholders for the generated catalogue.
- Without Razorpay keys, online payments stay `PENDING`; **COD** works out of the box for testing the full order flow.
- Prescription documents & product images are stored under `apps/api/uploads` (served at `/uploads/...`). Configure S3/GCS for production.