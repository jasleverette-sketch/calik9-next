import type { Metadata } from "next";
import AcademyPage, { type AcademyOffer } from "./AcademyPage";

export const metadata: Metadata = {
  title: "Cali K9 Online Academy",
  description:
    "The Cali K9® Online Academy: the complete 8-module, 50-step system plus a live Saturday Kickstart call, built by the trainer from Netflix's Canine Intervention. $27/month, cancel anytime.",
  // Draft membership sales page. Keep out of search while in review.
  robots: { index: false, follow: false },
};

// Academy checkout runs through the order-builder flow: kit offer (yes →
// checkout) → treats downsell → the combined payment link for the exact
// selection. The $27/mo payment links live in lib/package-checkout.ts.
const OFFER: AcademyOffer = {
  startUrl: "/training-kit-upsell?tier=academy",
  monthly: "$27/month",
  monthlyShort: "$27",
  monthlyLabel: "$27/Month",
  heroPrice: "$27/month. Instant access. Cancel anytime.",
};

export default function Page() {
  return <AcademyPage offer={OFFER} />;
}
