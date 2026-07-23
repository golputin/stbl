# Stable Launchpad (Vercel frontend)

Next.js UI for a DYOR-style memecoin launchpad on **Stable chain (988)**.

## How API works on Vercel

Browser always calls **same-origin** paths:

```text
https://your-app.vercel.app/api/health
https://your-app.vercel.app/api/tokens
```

Next.js rewrites those to your backend:

```text
http://104.245.34.139:8787/api/...
```

This avoids **mixed content** (HTTPS page blocked from calling HTTP APIs).

## Environment variables

| Name | Value | Notes |
|------|-------|-------|
| `NEXT_PUBLIC_API_URL` | *(empty)* | same-origin `/api` |
| `NEXT_PUBLIC_APP_NAME` | `Stable Launchpad` | optional |
| `NEXT_PUBLIC_CHAIN_ID` | `988` | optional |
| `API_BACKEND_URL` | `http://104.245.34.139:8787` | server-side rewrite target |

`.env.production` already contains these defaults.

## Deploy

1. Import `golputin/stbl` on Vercel
2. Framework: Next.js
3. Deploy
4. Optional: set `API_BACKEND_URL` in Vercel if the API host changes

## Local dev

```bash
# terminal 1 — API
cd ../api && npm start

# terminal 2 — frontend
cp .env.example .env.local
npm install
npm run dev
```

With rewrites, `http://localhost:3000/api/health` proxies to the backend.
