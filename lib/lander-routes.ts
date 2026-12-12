// Distraction-free funnel pages: no nav menu, no promo banner, no footer.
const LANDER_ROUTES = new Set([
  "/free-behavioral-assessment",
  "/free-behavior-assessment",
  "/free-behavior-assessment/results/pushy",
  "/free-behavior-assessment/results/fearful",
  "/free-behavior-assessment/results/untrained",
  "/dog-behavior-assessment",
  "/register-now",
  "/webinar-offer",
  "/webinar-offer/thank-you",
  "/academy",
  "/academy/thank-you",
  "/academy-founder",
  "/starter-bundle",
  "/starter-bundle/thank-you",
  "/book-your-call",
  "/book-your-call/thank-you",
  "/elite",
  "/vip",
  "/training-kit-upsell",
  "/turbo-treats-upsell",
  "/turbo-treats-chicken-hearts",
  "/program-welcome",
  "/all-access",
  "/self-paced-dog-training",
  "/online-dog-training",
  "/online-dog-training/thank-you",
  "/free-masterclass",
  "/free-masterclass/thank-you",
  "/free-masterclass/invite",
  "/free-masterclass/assessment",
  "/free-masterclass-live",
  "/free-masterclass-live/thank-you",
  "/admin/funnel-report",
  "/kpi",
]);

export function isLanderPath(pathname: string): boolean {
  return LANDER_ROUTES.has(pathname);
}

// Header shows only the centered logo (no menu, no cart), but the page keeps
// its footer and banner. Used by the evaluation landing pages.
const LOGO_ONLY_HEADER_ROUTES = new Set([
  "/evaluation-with-behavior-specialist",
  "/evaluation-with-behavior-specialist-v2",
  "/evaluation-with-behavior-specialist-long-beach",
  "/evaluation-with-behavior-specialist-los-gatos",
  "/evaluation-with-behavior-specialist-los-angeles",
  "/evaluation-with-behavior-specialist-miami",
  "/evaluation-with-behavior-specialist-san-jose",
]);

export function isLogoOnlyHeaderPath(pathname: string): boolean {
  return LOGO_ONLY_HEADER_ROUTES.has(pathname);
}

// No header bar at all on phones (the hero starts at the top of the screen).
// Desktop keeps the logo bar.
const NO_MOBILE_HEADER_ROUTES = new Set([
  "/free-masterclass",
  "/free-masterclass-live",
  "/free-masterclass/assessment",
]);

export function isNoMobileHeaderPath(pathname: string): boolean {
  return NO_MOBILE_HEADER_ROUTES.has(pathname);
}

// SecondClose: customers' private plan pages and the staff dashboard. These get
// no site header or footer, no ad pixels, no chat widget and no visit tracking,
// because their URLs must not reach anyone else. next.config.ts sets matching
// headers, including a policy that blocks outside scripts.
export function isPrivatePath(pathname: string): boolean {
  return /^\/(?:plan|secondclose)(?:\/|$)/.test(pathname);
}
