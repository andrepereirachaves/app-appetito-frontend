import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

// Somente em desenvolvimento: expoe bindings/vars do wrangler.jsonc
// (e do .dev.vars local, nunca commitado) para `next dev`.
// Em producao (build OpenNext/Worker e Docker) nao roda.
if (process.env.NODE_ENV === 'development') {
  await initOpenNextCloudflareForDev();
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Mantido: o Dockerfile copia .next/standalone. Nao conflita com o
  // OpenNext, que forca o modo standalone internamente no build dele
  // (NEXT_PRIVATE_STANDALONE) para gerar .open-next/.
  output: 'standalone',
  eslint: {
    ignoreDuringBuilds: true,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ];
  },
};

export default nextConfig;
