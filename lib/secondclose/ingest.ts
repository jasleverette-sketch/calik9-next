import type { Config } from "./config";
import { encrypt } from "./crypto";
import type { Db } from "./db";
import type { NormalizedCall } from "./webhook";

const STUCK_MS = 10 * 60_000;

/**
 * Store one delivery. The unique call_key makes this safe to repeat: only the
 * first delivery creates a row. `start` is true when a workflow should run,
 * which includes a redelivery whose first attempt never got going.
 */
export async function storeCall(db: Db, cfg: Config, c: NormalizedCall, now: Date): Promise<{ id: string; duplicate: boolean; start: boolean }> {
  const expires = new Date(now.getTime() + cfg.transcriptTtlHours * 3600_000);
  const [created] = await db.query<{ id: string }>(
    `insert into secondclose.call_events
       (call_key, location_id, contact_id, message_id, direction, duration_seconds, started_at, ended_at, ended_at_source,
        salesperson_id, transcript_enc, transcript_source, transcript_expires_at, created_at, updated_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$14)
     on conflict (call_key) do nothing returning id`,
    [c.callKey, c.locationId, c.contactId, c.messageId, c.direction, c.durationSeconds, c.startedAt?.toISOString() ?? null,
      c.endedAt?.toISOString() ?? null, c.endedAtSource, c.salespersonId, c.transcript ? encrypt(c.transcript) : null,
      c.transcript ? "webhook" : null, c.transcript ? expires.toISOString() : null, now.toISOString()],
  );
  if (created) return { id: created.id, duplicate: false, start: true };

  const [row] = await db.query<{ id: string; status: string; workflow_run_id: string | null; created_at: Date }>(
    `update secondclose.call_events set delivery_count = delivery_count + 1, updated_at = $2 where call_key = $1
     returning id, status, workflow_run_id, created_at`, [c.callKey, now.toISOString()]);
  const neverStarted = row.status === "received" && !row.workflow_run_id && now.getTime() - new Date(row.created_at).getTime() > STUCK_MS / 10;
  return { id: row.id, duplicate: true, start: neverStarted };
}
