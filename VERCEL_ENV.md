# Vercel environment variables

These are already set as production defaults in `.env.production` and code fallbacks:

```text
NEXT_PUBLIC_API_URL=http://104.245.34.139:8787
NEXT_PUBLIC_APP_NAME=Stable Launchpad
NEXT_PUBLIC_CHAIN_ID=988
```

No manual Vercel env setup is required for the first deploy.

When you move the API behind HTTPS/domain, update:

1. `.env.production` in this repo, **or**
2. Vercel → Project → Settings → Environment Variables → `NEXT_PUBLIC_API_URL`
