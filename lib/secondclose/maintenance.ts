import type { Db } from "./db";
import type { Deps } from "./deps";
import { MEDIA } from "./knowledge";
import { refreshPurchases } from "./purchase-check";

/** Copy approved media from code into the database, keeping any item switched off there. */
export async function syncMedia(db: Db) {
  for (const m of MEDIA) {
    await db.query(
      `insert into secondclose.approved_media (id, kind, data) values ($1,$2,$3::text::jsonb)
       on conflict (id) do update set kind = excluded.kind, data = excluded.data, synced_at = now()`, [m.id, m.kind, JSON.stringify(m)]);
  }
  // Removed from code means no longer approved.
  await db.query(`update secondclose.approved_media set active = false where not (id in (${MEDIA.map((_, i) => `$${i + 1}`).join(",")}))`, MEDIA.map((m) => m.id));
}

/** Erase one evaluation. A scrubbed call row stays so a late redelivery can't recreate it. */
export async function deleteEvaluation(db: Db, evaluationId: string) {
  await db.tx(async (t) => {
    await t.query(
      `update secondclose.call_events set contact_id = '', message_id = null, salesperson_id = null, started_at = null, ended_at = null,
         transcript_enc = null, status = 'deleted', status_reason = null where evaluation_id = $1`, [evaluationId]);
    await t.query("delete from secondclose.evaluations where id = $1", [evaluationId]);
    await t.query("update secondclose.audit_log set detail = null where evaluation_id = $1", [evaluationId]);
  });
}

export async function runMaintenance(deps: Deps): Promise<{ transcriptsCleared: number; deleted: number; purchasesChecked: number; stuckCalls: string[] }> {
  const { db, cfg, now } = deps;
  const at = now();
  const iso = (daysAgo: number) => new Date(at.getTime() - daysAgo * 86400_000).toISOString();
  await syncMedia(db);
  const cleared = await db.query(
    "update secondclose.call_events set transcript_enc = null where transcript_enc is not null and transcript_expires_at < $1 returning id", [at.toISOString()]);

  const old = await db.query<{ id: string }>("select id from secondclose.evaluations where created_at < $1", [iso(cfg.retentionDays)]);
  for (const e of old) await deleteEvaluation(db, e.id);
  await db.query("delete from secondclose.call_events where created_at < $1 and evaluation_id is null", [iso(cfg.retentionDays)]);
  await db.query("delete from secondclose.webhook_shapes where created_at < $1", [iso(30)]);
  await db.query("delete from secondclose.audit_log where created_at < $1", [iso(cfg.retentionDays)]);

  // Purchases made after the text went out: this is how conversions are measured.
  const open = await db.query<{ id: string }>(
    `select e.id from secondclose.evaluations e join secondclose.messages m on m.evaluation_id = e.id
     where m.status in ('sent','simulated') and e.created_at > $1 limit 300`, [iso(45)]);
  let checked = 0;
  for (const e of open) {
    try {
      await refreshPurchases(deps, e.id);
      checked++;
    } catch {
      // Picked up again tomorrow.
    }
  }
  const stuck = await db.query<{ id: string }>(
    "select id from secondclose.call_events where status in ('received','processing') and updated_at < $1 and created_at > $2",
    [new Date(at.getTime() - 30 * 60_000).toISOString(), iso(2)]);
  return { transcriptsCleared: cleared.length, deleted: old.length, purchasesChecked: checked, stuckCalls: stuck.map((s) => s.id) };
}
