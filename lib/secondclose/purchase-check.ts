import type { Deps } from "./deps";
import { describeError } from "./errors";
import { evaluatePurchases } from "./purchases";
import type { PurchaseStatus } from "./types";

/**
 * Ask GoHighLevel what this contact has bought, store the answer, and record
 * revenue from training bought after the evaluation. A permanent failure to
 * read purchases becomes "unknown", which never sends.
 */
export async function refreshPurchases(deps: Deps, evaluationId: string): Promise<PurchaseStatus> {
  const { db, ghl, cfg, now } = deps;
  const [ev] = await db.query<{ contact_id: string; started_at: Date | null; call_ended_at: Date | null }>(
    `select e.contact_id, e.call_ended_at,
       (select min(c.started_at) from secondclose.call_events c where c.evaluation_id = e.id) as started_at
     from secondclose.evaluations e where e.id = $1`, [evaluationId]);

  let status: PurchaseStatus;
  let purchases: Awaited<ReturnType<typeof evaluatePurchases>>["purchases"] = [];
  try {
    const txns = await ghl.getTransactions(ev.contact_id);
    const start = ev.started_at ?? ev.call_ended_at;
    ({ status, purchases } = evaluatePurchases(txns, ev.contact_id, start ? new Date(start) : null));
    if (status === "none" && cfg.customerTags.length) {
      const { tags } = await ghl.getContact(ev.contact_id);
      if (tags.some((t) => cfg.customerTags.includes(t))) status = "prior_customer"; // bought under another record
    }
  } catch (e) {
    if (describeError(e).retryable) throw e;
    status = "unknown";
  }
  await db.query("update secondclose.evaluations set purchase_status = $2, purchase_checked_at = $3, updated_at = now() where id = $1",
    [evaluationId, status, now().toISOString()]);
  for (const p of purchases) {
    await db.query(
      `insert into secondclose.conversion_events (evaluation_id, transaction_id, amount_cents, currency, product, occurred_at) values ($1,$2,$3,$4,$5,$6)
       on conflict (transaction_id) do update set amount_cents = excluded.amount_cents, updated_at = now()`,
      [evaluationId, p.id, Math.round((p.amount - p.amountRefunded) * 100), p.currency, (p.description || p.sourceName).slice(0, 120), p.createdAt]);
  }
  return status;
}
