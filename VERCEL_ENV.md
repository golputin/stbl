# Vercel env

Committed defaults (`.env.production`):

```text
NEXT_PUBLIC_API_URL=
NEXT_PUBLIC_APP_NAME=Stable Launchpad
NEXT_PUBLIC_CHAIN_ID=988
API_BACKEND_URL=http://104.245.34.139:8787
```

- **Do not** set `NEXT_PUBLIC_API_URL=http://...` on Vercel — that causes mixed-content errors.
- Keep `NEXT_PUBLIC_API_URL` empty so the browser uses `/api/*` on the Vercel domain.
- `API_BACKEND_URL` is server-only (Next rewrite target).
