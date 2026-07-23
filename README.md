# Stable Launchpad (Vercel frontend)

Next.js UI for a DYOR-style memecoin launchpad on **Stable chain (988)**.

- Trenches feed + search/filters
- Create token (wallet)
- Bonding-curve buy/sell
- Progress to DYOR V2 graduation

## Environment variables

Production defaults are committed in `.env.production`:

```text
NEXT_PUBLIC_API_URL=http://104.245.34.139:8787
NEXT_PUBLIC_APP_NAME=Stable Launchpad
NEXT_PUBLIC_CHAIN_ID=988
```

You can still override them in the Vercel dashboard if needed.

| Name | Default | Required |
|------|---------|----------|
| `NEXT_PUBLIC_API_URL` | `http://104.245.34.139:8787` | yes (has default) |
| `NEXT_PUBLIC_APP_NAME` | `Stable Launchpad` | optional |
| `NEXT_PUBLIC_CHAIN_ID` | `988` | optional |

## Deploy on Vercel

1. Import `golputin/stbl`
2. Framework: **Next.js**
3. Deploy (env defaults already in repo)
4. Optional: set HTTPS API URL later when available

## Local dev

```bash
cp .env.example .env.local
npm install
npm run dev
```

## API endpoints used

- `GET /api/health`
- `GET /api/config`
- `GET /api/stats`
- `GET /api/tokens`
- `GET /api/token/:addr`
- `GET /api/quote/buy?curve=&amount=`
- `GET /api/quote/sell?curve=&amount=`

The API runs on your server/VPS, not on Vercel.
