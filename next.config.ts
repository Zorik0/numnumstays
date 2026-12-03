import type { NextConfig } from "next";

// Links from the previous site (/room1 ... /room7 and *.html pages). If a stay is
// later renamed in the admin portal, its page redirects again to the new address.
const legacyStays: Record<string, string> = {
  room1: "ample-house",
  room2: "wonk-studio",
  room3: "jolly-house",
  room4: "snug-studio",
  room5: "comfy-pod",
  room6: "chillax-pod",
  room7: "light-house",
};

const nextConfig: NextConfig = {
  poweredByHeader: false,

  // Photos are stored ready-sized in Supabase Storage and served from its CDN,
  // so Vercel's image optimisation is never used (it is metered).
  images: { unoptimized: true },

  async redirects() {
    return [
      ...Object.entries(legacyStays).flatMap(([room, slug]) =>
        [`/${room}`, `/${room}.html`].map((source) => ({ source, destination: `/stays/${slug}`, permanent: true })),
      ),
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/about.html", destination: "/about", permanent: true },
      { source: "/terms.html", destination: "/terms", permanent: true },
      { source: "/animation.html", destination: "/", permanent: true },
    ];
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/admin",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/media/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      {
        source: "/og/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

export default nextConfig;
