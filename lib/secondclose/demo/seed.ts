import { AiError } from "../ai/provider";
import { getConfig, type Config } from "../config";
import { encrypt, hashToken } from "../crypto";
import type { Db } from "../db";
import type { Deps } from "../deps";
import { recordError } from "../errors";
import { deliver } from "../followup";
import { storeCall } from "../ingest";
import { syncMedia } from "../maintenance";
import { recordEngagement } from "../page";
import { analyzeCall, generateFollowUp, markFailed, matchCall } from "../pipeline";
import { normalize } from "../webhook";
import { demoProvider } from "./ai";
import { caseByKey, DEMO_CALENDAR, DEMO_SALESPERSON } from "./cases";
import { demoGhl } from "./ghl";

// Fills the in-memory demo database by running the synthetic calls through the
// real pipeline. These links only ever work in demo mode, so they can be public.
export const DEMO_TOKENS = {
  active: "demo-morgan-and-biscuit-0000000000000000000",
  expired: "demo-parker-and-maple-000000000000000000000",
};

/** Demo overrides for the settings that come from the environment in real use. */
export function demoConfig(): Config {
  return { ...getConfig(), calendarIds: [DEMO_CALENDAR], salespeople: [DEMO_SALESPERSON], mode: "DRY_RUN" };
}

const HOUR = 3600_000;

export async function seedDemo(db: Db) {
  const cfg = demoConfig();
  const ghl = demoGhl();
  await syncMedia(db);

  // Same ids on every start, so a dashboard link survives a restart.
  await db.exec(`
    create sequence secondclose.demo_seq;
    alter table secondclose.evaluations alter column id set default md5('secondclose-demo-' || nextval('secondclose.demo_seq'))::uuid;`);

  const now = Date.now();
  const yesterdayNoon = pacificNoon(now - 24 * HOUR);

  async function call(key: string, start: Date, opts: { failAnalysis?: boolean } = {}) {
    const c = caseByKey(key);
    const end = new Date(start.getTime() + c.durationSeconds * 1000);
    const deps: Deps = { db, ghl, ai: demoProvider(opts.failAnalysis ? { fail: new AiError("http_529", true) } : {}), cfg, now: () => new Date(end.getTime() + 90_000) };
    ghl.appointments.set(c.contactId, [{ id: `demoAppt${key}`, calendarId: DEMO_CALENDAR, status: "confirmed", startTime: new Date(start.getTime() - 60_000), assignedUserId: DEMO_SALESPERSON.id, deleted: false }]);
    const n = normalize({ customData: {
      locationId: cfg.locationId, contactId: c.contactId, messageId: `demoCall${key}`, callDuration: c.durationSeconds, callDirection: "outbound",
      callStartedAt: start.toISOString(), salespersonId: DEMO_SALESPERSON.id, transcript: c.transcript,
    } }, cfg);
    if (!n.ok) throw new Error(`demo seed: ${n.reason}`);
    const stored = await storeCall(db, cfg, n.call, deps.now());
    const m = await matchCall(deps, stored.id, `demo-seed-${key}`);
    if ("done" in m) return null;
    await db.query("update secondclose.evaluations set created_at = $2 where id = $1", [m.evaluationId, end.toISOString()]);
    try {
      if ((await analyzeCall(deps, stored.id, m.evaluationId)).eligible) await generateFollowUp(deps, m.evaluationId);
    } catch (e) {
      await recordError(db, "analyze", e, { evaluationId: m.evaluationId, callEventId: stored.id });
      await markFailed(deps, stored.id, m.evaluationId);
    }
    return { id: m.evaluationId, deps, end };
  }

  /** What the Approve button does, then the simulated send 35 minutes after the call. */
  async function approveAndSend(e: { id: string; deps: Deps; end: Date }, token: string) {
    const at = new Date(e.end.getTime() + 35 * 60_000);
    await db.query("update secondclose.pages set status = 'active', token_hash = $2, token_enc = $3 where evaluation_id = $1", [e.id, hashToken(token), encrypt(token)]);
    await db.query("update secondclose.evaluations set status = 'approved' where id = $1", [e.id]);
    const [m] = await db.query<{ id: string }>(
      "update secondclose.messages set status = 'scheduled', approved_by = 'Demo', approved_at = $2 where evaluation_id = $1 returning id", [e.id, at.toISOString()]);
    await deliver({ ...e.deps, now: () => at }, m.id);
    return at;
  }

  // Oldest first, so the newest ends up on top of the dashboard.
  const expired = (await call("expired_page", new Date(yesterdayNoon.getTime() - 40 * 24 * HOUR)))!;
  await approveAndSend(expired, DEMO_TOKENS.expired);

  const sold = caseByKey("completed_sold");
  const soldAt = new Date(yesterdayNoon.getTime() - 3 * HOUR);
  ghl.transactions.set(sold.contactId, [{
    id: "demoTxn1", contactId: sold.contactId, status: "succeeded", amount: 2497, amountRefunded: 0, currency: "USD",
    createdAt: new Date(soldAt.getTime() + 11 * 60_000).toISOString(), sourceType: "funnel", sourceName: "Elite In-Person", description: "Elite In-Person Dog Training Package",
  }]);
  await call("completed_sold", soldAt);
  await call("support", new Date(yesterdayNoon.getTime() - 2 * HOUR));
  await call("rescheduled", new Date(yesterdayNoon.getTime() - HOUR));

  const main = (await call("completed_unsold", yesterdayNoon))!;
  const sentAt = await approveAndSend(main, DEMO_TOKENS.active);
  const session = "demo-session-1";
  const events: [string, string][] = [["page_view", ""], ["faq_open", "payment_plans"], ["video_play", ""], ["primary_cta", ""], ["next_step", "share_with_partner"]];
  for (const [i, [type, value]] of events.entries()) {
    await recordEngagement(db, { token: DEMO_TOKENS.active, session, type, value }, new Date(sentAt.getTime() + (i + 4) * 60_000));
  }

  const recent = (hoursAgo: number) => new Date(now - hoursAgo * HOUR);
  await call("do_not_contact", recent(6));
  await call("interrupted", recent(5));
  await call("callback", recent(4.5));
  await call("ai_outage", recent(4), { failAnalysis: true });
  await call("injection", recent(3));
  await call("no_price", recent(2));
  await call("no_dog_name", recent(1));
}

/** 12:30pm Pacific (give or take the daylight saving hour) on the day of `t`. */
function pacificNoon(t: number): Date {
  const d = new Date(t);
  d.setUTCHours(20, 30, 0, 0);
  return d;
}
