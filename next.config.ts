import type { NextConfig } from "next";
import { withWorkflow } from "workflow/next";

// SecondClose pages hold one customer's plan, so they are kept out of search
// engines, shared caches and referrer headers.
const PRIVATE_HEADERS = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Cache-Control", value: "private, no-store, max-age=0" },
  { key: "X-Content-Type-Options", value: "nosniff" },
];

// Only our own scripts run on those pages, so ad or recording tags added to the
// site later still can't read them. Development needs eval and websockets.
const dev = process.env.NODE_ENV === "development";
const MEDIA_HOST = "https://assets.cdn.filesafe.space";
const PRIVATE_CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: ${MEDIA_HOST}`,
  `media-src 'self' ${MEDIA_HOST}`,
  "font-src 'self'",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");
const PRIVATE_PAGES = ["/plan/:path*", "/secondclose/:path*"];

const nextConfig: NextConfig = {
  // Loads its WebAssembly build from disk. Only used by demo mode and tests.
  serverExternalPackages: ["@electric-sql/pglite"],
  async headers() {
    return [
      ...PRIVATE_PAGES.map((source) => ({ source, headers: [...PRIVATE_HEADERS, { key: "Content-Security-Policy", value: PRIVATE_CSP }] })),
      { source: "/api/secondclose/:path*", headers: PRIVATE_HEADERS },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "cdn.shopify.com" },
      { protocol: "https", hostname: "images.leadconnectorhq.com" },
      { protocol: "https", hostname: "assets.cdn.filesafe.space" },
      { protocol: "https", hostname: "calik9.com" },
    ],
  },
  async redirects() {
    return [
      // Retired funnel page / renamed pages
      { source: "/online-courses", destination: "/academy-menu", permanent: true },
      // Academy VIP tier retired from the menu (2026-10-30). Temporary so it can return.
      { source: "/vip", destination: "/academy-menu", permanent: false },
      { source: "/starter-bundle-downsell", destination: "/starter-bundle", permanent: false },
      // Pre-migration slugs → calik9.com canonical slugs
      { source: "/about", destination: "/about-us", permanent: true },
      { source: "/contact", destination: "/contact-us", permanent: true },
      { source: "/evaluation", destination: "/evaluation-with-behavior-specialist", permanent: true },
      { source: "/evaluation-with-jas", destination: "/evaluation-with-behavior-specialist", permanent: true },
      { source: "/coaching", destination: "/business-coaching", permanent: true },
      { source: "/online-training", destination: "/online-training-program2", permanent: true },
      { source: "/zoom-group", destination: "/zoom-group-class", permanent: true },
      // Mini Courses / Starter Course intentionally disabled; redirect both
      // legacy slugs to the services hub so old URLs still land somewhere.
      { source: "/starter-course", destination: "/newclientservices", permanent: true },
      { source: "/mini-courses", destination: "/newclientservices", permanent: true },
      { source: "/services", destination: "/newclientservices", permanent: true },
      // Legacy 1-week board & train (deleted earlier) → main Board & Train page
      { source: "/board-train-1week", destination: "/board-and-train", permanent: true },
      { source: "/checkout-1week-board-training", destination: "/board-and-train", permanent: true },
      // Calik9.com had /home as an alias for /
      { source: "/home", destination: "/", permanent: true },
      // Team page hidden for now — keep the route file but redirect visits.
      { source: "/team", destination: "/about-us", permanent: false },
    ];
  },
};

export default withWorkflow(nextConfig);
