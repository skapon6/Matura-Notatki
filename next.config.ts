// next.config.ts (lub next.config.js / next.config.mjs)
import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  // Wygenerowane nagłówki bezpieczeństwa pod ocenę A+
  async headers() {
    const cspDirectives = [
      "default-src 'self'",
      isProd
        ? "script-src 'self' 'unsafe-inline' https://js.stripe.com https://va.vercel-scripts.com"
        : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://va.vercel-scripts.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://*.supabase.co https://upload.wikimedia.org",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.stripe.com https://vitals.vercel-insights.com",
      "frame-src 'self' https://js.stripe.com https://hooks.stripe.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      ...(isProd ? ["upgrade-insecure-requests"] : []),
    ];

    return [
      {
        source: "/(.*)",
        headers: [
          // 1. Ochrona przed Clickjackingiem
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          // 2. Blokada MIME-sniffingu
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          // 3. Kontrola nagłówka Referrer
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          // 4. Wymuszenie HTTPS (HSTS wyłącznie na produkcji, żeby nie psuć http://localhost)
          ...(isProd
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains; preload",
                },
              ]
            : []),
          // 5. Permissions-Policy
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(self), geolocation=(), browsing-topics=()",
          },
          // 6. Content-Security-Policy
          {
            key: "Content-Security-Policy",
            value: cspDirectives.join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;