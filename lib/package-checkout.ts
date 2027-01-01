// Package-funnel checkout: Elite / VIP / Academy → Training Kit offer →
// (if declined) Turbo Treats downsell → one combined payment link per
// selection. Create one GHL payment link per combination and drop the URLs
// in below. The kit now ships with BOTH bags of Turbo Treats, so saying yes
// to the kit goes straight to checkout — the treats step only runs when the
// kit was declined. That makes three links per tier: tier, tier-kit,
// tier-treats. VIP already includes the kit, so it skips the kit step and
// has no vip-kit link.

export type Tier = "elite" | "vip" | "academy" | "academy-founder" | "all-access";

export const TIER_INFO: Record<
  Tier,
  { name: string; price: number; priceLabel: string; renewalNote?: string }
> = {
  elite: { name: "Cali K9 Elite", price: 997, priceLabel: "$997" },
  vip: { name: "Cali K9 VIP", price: 2497, priceLabel: "$2,497" },
  "all-access": { name: "Cali K9 All Access", price: 1997, priceLabel: "$1,997" },
  academy: { name: "Cali K9 Academy", price: 27, priceLabel: "$27/month", renewalNote: "first month, then $27/month" },
  // Past-client founder rate (/academy-founder): $47/mo for 12 months, then $97/mo.
  "academy-founder": {
    name: "Cali K9 Academy",
    price: 47,
    priceLabel: "$47/month",
    renewalNote: "first month, then $47/month through month 12, then $97/month",
  },
};

export const KIT_PRICE = 197;
export const TREATS_PRICE = 27;

// Keys: `${tier}` | `${tier}-kit` | `${tier}-treats`
// A null entry leaves that button inert until the payment link is pasted in.
export const PAYMENT_LINKS: Record<string, string | null> = {
  "elite": "https://link.fastpaydirect.com/payment-link/6aa88de332f95ae35594aa11", // $997
  "elite-kit": "https://link.fastpaydirect.com/payment-link/6aa891f332f95ae35594aa1c", // $997 + $197 kit = $1,194
  "elite-treats": "https://link.fastpaydirect.com/payment-link/6aa8922fceb12d9fc1a8ce53", // $1,024
  "vip": "https://link.fastpaydirect.com/payment-link/6aa8929fceb12d9fc1a8ce54", // $2,497
  "vip-treats": "https://link.fastpaydirect.com/payment-link/6aa892c932f95ae35594aa1e", // $2,524
  // Academy moved to $27/mo (Jan 2027): same GHL links, switched to the
  // "CALI K9 ACADEMY $27/month" price, redirects updated to the new totals.
  "academy": "https://link.fastpaydirect.com/payment-link/6a9617c6d6768df054449011", // $27/mo → /program-welcome?tier=academy&total=27
  "academy-kit": "https://link.fastpaydirect.com/payment-link/6abae8c1c0e70c7fefb711c8", // $27/mo + $197 kit → /program-welcome?tier=academy&total=224
  "academy-treats": "https://link.fastpaydirect.com/payment-link/6abae9b8c0e70c7fefb711ce", // $27/mo + $27 treats → /program-welcome?tier=academy&total=54
  "all-access": "https://link.fastpaydirect.com/payment-link/6ac6aa85075ea22a20cdcf99", // $1,997 → /program-welcome?tier=all-access&total=1997
  "all-access-kit": "https://link.fastpaydirect.com/payment-link/6b1713005655bbe50c8cdc2b", // $1,997 + $197 kit = $2,194 → /program-welcome?tier=all-access&total=2194
  "all-access-treats": "https://link.fastpaydirect.com/payment-link/6b1713fc69d7f15863abf625", // $1,997 + $27 treats = $2,024 → /program-welcome?tier=all-access&total=2024
  "academy-founder": null, // $47/mo × 12 then $97/mo — PASTE GHL LINK → /program-welcome?tier=academy-founder&total=47
  "academy-founder-kit": null, // $47/mo + $197 kit — PASTE GHL LINK → /program-welcome?tier=academy-founder&total=244
  "academy-founder-treats": null, // $47/mo + $27 treats — PASTE GHL LINK → /program-welcome?tier=academy-founder&total=74
};

export function comboKey(tier: Tier, kit: boolean, treats: boolean): string {
  return [tier, kit ? "kit" : null, treats ? "treats" : null].filter(Boolean).join("-");
}

export function checkoutUrl(tier: Tier, kit: boolean, treats: boolean): string | null {
  return PAYMENT_LINKS[comboKey(tier, kit, treats)] ?? null;
}

export function parseTier(value: string | null): Tier {
  if (value === "vip" || value === "academy" || value === "academy-founder" || value === "all-access") return value;
  return "elite";
}
