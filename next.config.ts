import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/lib/i18n/request.ts");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "www.iccbbg.com",
      },
      {
        protocol: "https",
        hostname: "plus.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "img.youtube.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
    formats: ["image/avif", "image/webp"],
    qualities: [75, 90],
  },
  experimental: {
    // Every public page lives under /[locale] and reads the locale from `params`, which the dev-only
    // "instant navigation" check flags on every route. Validate only segments that opt in with
    // `export const instant = true` (no effect on production builds).
    instantInsights: {
      validationLevel: "manual-warning",
    },
    optimizePackageImports: [
      "@phosphor-icons/react",
      "framer-motion",
      "recharts",
    ],
  },
};

export default withNextIntl(nextConfig);
