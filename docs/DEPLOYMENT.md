# Deployment Guide

## Prerequisites
- Node.js 20+ and npm
- Docker (for PostgreSQL) or an external PostgreSQL 16 instance
- A Razorpay account (test keys for staging, live keys for production)
- SMTP credentials for email notifications (optional but recommended)

## 1. Database
```bash
docker compose up -d            # local Postgres
# or set DATABASE_URL to a managed Postgres (RDS, Cloud SQL, Neon, ...)
```

## 2. Backend (apps/api)
```bash
npm install
npx prisma generate
npx prisma migrate deploy         # apply migrations in production
npm run build                     # compiles to dist/
npm start                         # runs dist/server.js
```

Environment variables (see `.env.example`):
- `DATABASE_URL` — PostgreSQL connection string
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` — long random strings
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- `SMTP_*` for email, `TWILIO_*` for SMS/WhatsApp (optional)

> Generate migrations for production instead of `db push`:
> ```bash
> npx prisma migrate dev --name init
> ```

## 3. Frontend (apps/web)
```bash
npm install
npm run build
npm start
```
Set `NEXT_PUBLIC_API_URL` (e.g. `https://api.example.com/api`) and
`NEXT_PUBLIC_RAZORPAY_KEY_ID` at build time.

## 4. Reverse proxy / TLS
Terminate TLS at Nginx/Caddy and proxy `/api` and `/uploads` to the API, `/` to Next.js.
Configure the Razorpay webhook to point at `https://api.example.com/api/payments/webhook`.

## 5. Production checklist
- [ ] Strong `JWT_*` secrets
- [ ] HTTPS everywhere
- [ ] Razorpay live keys + webhook secret
- [ ] S3/GCS bucket for uploads & prescriptions (replace local storage)
- [ ] Database backups enabled
- [ ] SMTP / WhatsApp provider configured
- [ ] CORS restricted to the storefront origin
- [ ] Rate limiting at the proxy (e.g. fail2ban / Cloudflare)
- [ ] Audit logs shipped to a log sink
- [ ] Verify prescription workflow with a real reviewer account

## Scaling notes
- The API is stateless (JWT) → run multiple instances behind a load balancer.
- Use connection pooling (PgBouncer) for many API instances.
- Move image/prescription storage to object storage + CDN.
- Offload emails/SMS to a queue (e.g. BullMQ + Redis) for high volume.