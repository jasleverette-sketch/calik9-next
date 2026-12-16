import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The encrypted Ask Jas and mentorship libraries are read from disk by the API route.
  outputFileTracingIncludes: {
    "/api/ask-jas": ["./data/ask-jas-library.enc"],
    "/api/mentor": ["./data/mentor-library.enc"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "cdn.shopify.com" },
      { protocol: "https", hostname: "images.leadconnectorhq.com" },
      { protocol: "https", hostname: "assets.cdn.filesafe.space" },
      { protocol: "https", hostname: "calik9.com" },
    ],
  },
  async rewrites() {
    return [
      // Trainer & Business Mentorship landing page (static HTML in public/trainer-mentorship).
      { source: "/trainer-mentorship", destination: "/trainer-mentorship/index.html" },
    ];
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
      // Short link for texting leads: /ba opens the behavior assessment quiz.
      // (/ba/results/{type} are real pages, see app/ba/results.)
      { source: "/ba", destination: "/free-behavior-assessment", permanent: false },
      { source: "/ba/results", destination: "/free-behavior-assessment", permanent: false },
      // Team page hidden for now — keep the route file but redirect visits.
      { source: "/team", destination: "/about-us", permanent: false },
    ];
  },
};

export default nextConfig;
