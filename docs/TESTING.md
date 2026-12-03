# Testing Guide

## Automated smoke test
With the API running on :4000 and the database seeded:
```bash
bash scripts/smoke.sh
```
This exercises registration, login, OTP, cart, coupon, checkout (COD), invoice,
prescription enforcement, admin dashboard, reports and RBAC.

## Type checks & builds
```bash
# Backend
cd apps/api && npm run typecheck && npm run build

# Frontend
cd apps/web && npm run typecheck && npm run build
```

## Manual test scenarios

### Customer — happy path
1. Register / login as `customer@hkg.in`.
2. Search "dog" → suggestions appear; open a product.
3. Add to cart, apply `WELCOME10`, verify totals update.
4. Checkout with COD → order placed.
5. Open the order → download invoice PDF.
6. Reorder → items return to cart.

### Prescription enforcement (critical)
1. Add a product marked **Rx Required** (e.g. Meloxicam) to cart.
2. Checkout **without** a prescription → request is rejected (HTTP 400).
3. Checkout **with** a prescription file → order enters `PRESCRIPTION_VERIFICATION_PENDING`.
4. Login as `admin@hkg.in` → **Prescriptions** → Approve (enter professional ID).
5. Order status becomes `PROCESSING`. Rejecting blocks fulfilment.

### Payments
- **COD**: works without any gateway configuration.
- **Razorpay**: set `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` (API) and
  `NEXT_PUBLIC_RAZORPAY_KEY_ID` (web). Cards/UPI/netbanking open the Razorpay
  checkout; the server verifies the signature before marking the payment captured.
- Tampered signatures are rejected (see `verifyRazorpaySignature`).

### Admin
- Dashboard metrics, product create/edit/delete, inventory adjust, coupon create,
  order status update, customer block/unblock, seller approval, CSV exports.

### RBAC
- A customer token hitting `/admin/*` returns **403**.

## Test data reset
```bash
cd apps/api
npx prisma db push --force-reset
npm run seed
```