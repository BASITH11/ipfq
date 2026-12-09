import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const baseConfig: NextConfig = {
  poweredByHeader: false,
  // Keep the original WordPress-style addresses exactly: /about/, /events-2/ …
  trailingSlash: true,
  // Demo pages of the old WordPress theme were removed; their addresses go somewhere useful.
  async redirects() {
    const home = ["/2022/:path*", "/2023/:path*", "/author/:path*", "/category/:path*", "/tag/:path*", "/comments/:path*", "/feed/:path*"];
    const details = ["portfolio-details", "portfolio-details-list", "portfolio-details-list-2", "portfolio-details-slider", "portfolio-details-video"];
    const gallery = ["/portfolio", "/portfolio/feed/:path*", "/portfolio-cat/:path*", ...details.map((d) => `/portfolio/${d}/:path*`)];
    return [
      ...home.map((source) => ({ source, destination: "/", permanent: true })),
      ...gallery.map((source) => ({ source, destination: "/gallery/", permanent: true })),
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  serverExternalPackages: ["sharp", "@node-rs/argon2"],
  // Image uploads go through Server Actions; allow up to 10 MB files plus form overhead.
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
};

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) return baseConfig;
  // Test server only: run Next.js helper tasks inside the main program instead of starting a
  // separate program for each page. On a computer short of memory, Windows can refuse to start
  // those programs (error code 3221225794 "static paths worker exited").
  return { ...baseConfig, experimental: { ...baseConfig.experimental, workerThreads: true } };
}
