# Deployment Guide (permanent, warning-free)

This project is a monorepo with two apps:

- `apps/web` — Next.js frontend → **Vercel**
- `apps/api` — Express + Prisma backend → **Render** (with managed Postgres)

The Codespace link shows a GitHub "development port" warning because it is a
forwarded dev port. Deploying to Vercel + Render gives a normal HTTPS URL with
no warning.

---

## 1. Backend (Render)

`render.yaml` (repo root) defines everything as a Render Blueprint.

1. Push the repo to GitHub (already done).
2. In Render: **New → Blueprint** → pick the repo `thirisha2006-S/Harikrishna-Group`.
3. Render reads `render.yaml` and creates:
   - Web service `hkg-api` (Node)
   - Free Postgres `hkg-db`
4. Set the optional secrets in the service env (Razorpay, SMTP). JWT secrets are
   auto-generated.
5. Deploy. The build runs `npm install && prisma generate && npm run build`; the
   pre-deploy runs `prisma db push && npm run seed` (seeds the 127-product
   catalogue on first boot; safe to re-run).

Your API URL will look like `https://hkg-api.onrender.com`. Health check:
`https://hkg-api.onrender.com/api/health`.

> Note: Render's free tier sleeps after inactivity and the local `uploads/`
> folder is ephemeral. Use S3/GCS for production uploads and a paid instance for
> always-on.

## 2. Frontend (Vercel)

1. In Vercel: **Add New → Project** → import the GitHub repo.
2. Set **Root Directory** to `apps/web`.
3. Add Environment Variable:
   - `NEXT_PUBLIC_API_URL` = `https://hkg-api.onrender.com/api` (your Render URL + `/api`)
   - (optional) `NEXT_PUBLIC_RAZORPAY_KEY_ID`
4. Deploy. Vercel auto-detects Next.js.

Your site will be at `https://<project>.vercel.app` — a permanent HTTPS link with
no Codespace warning.

## 3. Local development (unchanged)

```bash
docker compose up -d          # Postgres
cd apps/api && npm run dev    # API :4000
cd apps/web && npm run dev    # Web :3000 (proxies /api -> :4000)
```

## Environment variables

See `.env.example`. Required in production: `DATABASE_URL` (provided by Render),
`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (auto-generated). Optional: Razorpay
keys, SMTP, Twilio.