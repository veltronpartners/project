import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Default is 1MB. Several forms upload files through Server Actions —
    // staff onboarding alone allows a 10MB photo + a 25MB ID document in the
    // same submission (app/staff-onboarding/[token]/actions.ts) — so the
    // platform limit needs real headroom, not just the default.
    serverActions: {
      bodySizeLimit: "40mb",
    },
  },
};

export default nextConfig;
