/** @type {import('next').NextConfig} */
const BACKEND = (process.env.API_BACKEND_URL || "http://104.245.34.139:8787").replace(
  /\/$/,
  ""
);

const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  // Browser (HTTPS on Vercel) → same-origin /api/* → rewrite to HTTP backend.
  // Avoids mixed-content blocks without needing TLS on the API server.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND}/api/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
