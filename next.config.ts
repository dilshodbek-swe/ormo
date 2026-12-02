import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    // forbidden() / unauthorized() — admin panelga rol bo'yicha kirish uchun
    authInterrupts: true,
    // Admin rasm yuklashi: bitta fayl ≤ 5 MB + multipart sarlavhalari uchun zaxira
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
  cacheComponents: true,
  // Akkaunt sahifalari dashboard ichiga ko'chdi — eski havolalar ishlashda davom etadi
  redirects: async () =>
    ["profile", "orders", "settings"].map((page) => ({
      source: `/${page}`,
      destination: `/dashboard/${page}`,
      permanent: false,
    })),
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
