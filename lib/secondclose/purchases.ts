// What counts as buying a training package.
//
// Source of truth: GoHighLevel payment transactions. The $27 evaluation is
// sold through several checkouts and at several prices (coupons), and the
// self-paced program also costs $27, so a product is recognized by its
// description and never by its amount. Anything unrecognized is "unknown",
// which stops automatic sending.

export type Transaction = {
  id: string;
  contactId: string;
  status: string;
  amount: number; // dollars
  amountRefunded: number;
  currency: string;
  createdAt: string;
  sourceType: string;
  sourceName: string;
  description: string;
};

export type ProductKind = "evaluation" | "training" | "merchandise" | "unknown";

const EVALUATION = /\bevaluation\b|\beval\b/i;
const TRAINING =
  /in[- ]person|\belite\b|\bvip\b|all[- ]access|\bacademy\b|\bsessions?\b|semi[- ]private|\bprivate\b|group class|zoom group|board\s*(?:and|&|\+)\s*train|5[- ]pillar|online training|self[- ]paced|training (?:package|course|program|system)|coaching|membership|masterclass|workshop/i;
const MERCHANDISE = /starter kit|training kit|turbo treats?|beef liver|chicken hearts|\btreats?\b|\bleash\b|\bcollar\b/i;
// Small store orders are merchandise. Larger imports do not say what was bought.
const MERCHANDISE_MAX = 90;

export function classifyProduct(t: Transaction): ProductKind {
  const d = t.description.trim();
  // The charge description lists every item on the order, so it wins over the checkout's name.
  // "Subscription update" and invoice numbers say nothing about the product.
  const useful = d && !/^subscription update$/i.test(d) && !/^payment for invoice/i.test(d);
  const label = useful ? d : t.sourceName;
  if (t.sourceType === "external") return t.amount <= MERCHANDISE_MAX ? "merchandise" : "unknown";
  // An order bump can put training and an evaluation on one charge. Remove the
  // evaluation item, then see whether anything else on the order is training.
  const rest = label.split(/\s\+\s/).filter((item) => !EVALUATION.test(item)).join(" + ");
  if (rest && TRAINING.test(rest)) return "training";
  if (EVALUATION.test(label)) return "evaluation";
  if (MERCHANDISE.test(label)) return "merchandise";
  return "unknown";
}

export type PurchaseResult = {
  status: "none" | "purchased" | "prior_customer" | "unknown";
  purchases: Transaction[]; // training bought after the evaluation
};

// Money that moved, fully or partly kept.
const PAID = new Set(["succeeded", "partially_refunded"]);
const SETTLED_WITHOUT_SALE = new Set(["failed", "refunded", "voided", "canceled", "cancelled"]);

export function evaluatePurchases(txns: Transaction[], contactId: string, callStartedAt: Date | null): PurchaseResult {
  // The API was asked for one contact. Anything else means the answer can't be trusted.
  if (txns.some((t) => t.contactId !== contactId)) return { status: "unknown", purchases: [] };
  let unknown = false;
  const training: Transaction[] = [];
  for (const t of txns) {
    const kind = classifyProduct(t);
    if (PAID.has(t.status)) {
      if (kind === "training") training.push(t);
      else if (kind === "unknown") unknown = true;
    } else if (!SETTLED_WITHOUT_SALE.has(t.status) && kind !== "evaluation" && kind !== "merchandise") {
      unknown = true; // pending or a status we have never seen
    }
  }
  const after = training.filter((t) => !callStartedAt || Date.parse(t.createdAt) >= callStartedAt.getTime());
  if (after.length) return { status: "purchased", purchases: after };
  if (training.length) return { status: "prior_customer", purchases: [] };
  return { status: unknown ? "unknown" : "none", purchases: [] };
}
