import { AiError } from "./ai/provider";
import type { Db } from "./db";
import { GhlError } from "./ghl";

/** Reduce any error to something safe to store: no response bodies, no customer data. */
export function describeError(e: unknown): { code: string; message: string; retryable: boolean } {
  if (e instanceof AiError) return { code: `ai_${e.code}`, message: e.message, retryable: e.retryable };
  if (e instanceof GhlError) return { code: `ghl_${e.status || "no_response"}`, message: e.message, retryable: e.retryable };
  const name = e instanceof Error ? e.name : "Error";
  const pg = (e as { code?: unknown })?.code;
  return { code: typeof pg === "string" && /^[A-Z0-9_]{3,30}$/i.test(pg) ? `db_${pg}` : "unexpected", message: `Unexpected ${name.slice(0, 40)}`, retryable: true };
}

export async function recordError(db: Db, stage: string, e: unknown, ids: { evaluationId?: string | null; callEventId?: string | null }) {
  const d = describeError(e);
  await db.query(
    "insert into secondclose.processing_errors (evaluation_id, call_event_id, stage, code, message, retryable) values ($1,$2,$3,$4,$5,$6)",
    [ids.evaluationId ?? null, ids.callEventId ?? null, stage, d.code, d.message, d.retryable],
  );
  return d;
}

export async function audit(db: Db, actor: string, action: string, evaluationId: string | null, detail?: string) {
  await db.query("insert into secondclose.audit_log (actor, action, evaluation_id, detail) values ($1,$2,$3,$4)", [actor, action, evaluationId, detail ?? null]);
}
