import { getConfig, type Config, type Mode } from "@/lib/secondclose/config";
import { decrypt } from "@/lib/secondclose/crypto";
import { migrate, openPglite, type Db } from "@/lib/secondclose/db";
import type { Deps } from "@/lib/secondclose/deps";
import { demoProvider } from "@/lib/secondclose/demo/ai";
import { caseByKey, DEMO_CALENDAR, DEMO_SALESPERSON } from "@/lib/secondclose/demo/cases";
import { fakeGhl, type FakeGhl } from "@/lib/secondclose/demo/ghl";
import { deliver } from "@/lib/secondclose/followup";
import { storeCall } from "@/lib/secondclose/ingest";
import { syncMedia } from "@/lib/secondclose/maintenance";
import { analyzeCall, generateFollowUp, matchCall } from "@/lib/secondclose/pipeline";
import type { Transaction } from "@/lib/secondclose/purchases";
import { normalize } from "@/lib/secondclose/webhook";

/** Noon Pacific on a Monday, when every call in these tests starts. */
export const CALL_START = new Date("2026-12-14T20:00:00Z");
const MIN = 60_000;

/** A private database, a fake GoHighLevel and a clock the test controls. */
export async function createWorld(mode: Mode = "AUTOMATIC", over: Partial<Config> = {}) {
  const db: Db = await openPglite();
  await migrate(db);
  await syncMedia(db);
  await db.query("update secondclose.settings set value = 'true'::jsonb where key = 'outbound_enabled'");
  const ghl: FakeGhl = fakeGhl();
  const contacts = [...ghl.contacts.keys()];
  const clock = { at: CALL_START };
  const ai = demoProvider();
  const cfg: Config = { ...getConfig(), mode, calendarIds: [DEMO_CALENDAR], salespeople: [DEMO_SALESPERSON], testContactIds: contacts, publicBaseUrl: "https://example.test", ...over };
  const deps: Deps & { ai: typeof ai; ghl: FakeGhl } = { db, ghl, ai, cfg, now: () => clock.at };
  let runs = 0;

  const w = {
    db, ghl, cfg, deps, clock,
    minutesAfterStart(m: number) { clock.at = new Date(CALL_START.getTime() + m * MIN); },

    book(contactId: string, over: Record<string, unknown> = {}) {
      const list = ghl.appointments.get(contactId) ?? [];
      list.push({ id: `appt${contactId}${list.length}`, calendarId: DEMO_CALENDAR, status: "confirmed", startTime: CALL_START, assignedUserId: DEMO_SALESPERSON.id, deleted: false, ...over });
      ghl.appointments.set(contactId, list);
    },

    payload(key: string, over: Record<string, unknown> = {}) {
      const c = caseByKey(key);
      return { customData: {
        locationId: cfg.locationId, contactId: c.contactId, messageId: `call_${key}`, callDuration: c.durationSeconds,
        callStartedAt: CALL_START.toISOString(), salespersonId: DEMO_SALESPERSON.id, transcript: c.transcript, ...over,
      } };
    },

    async receive(key: string, over: Record<string, unknown> = {}) {
      const n = normalize(w.payload(key, over), cfg);
      if (!n.ok) throw new Error(n.reason);
      const end = n.call.endedAt ?? new Date(CALL_START.getTime() + caseByKey(key).durationSeconds * 1000);
      if (clock.at < end) clock.at = new Date(end.getTime() + MIN);
      return storeCall(db, cfg, n.call, clock.at);
    },

    /** The same steps, in the same order, as processCallWorkflow. */
    async process(callId: string) {
      const m = await matchCall(deps, callId, `run${++runs}`);
      if ("done" in m) return { done: m.done, evaluationId: null, messageId: null };
      if (!(await analyzeCall(deps, callId, m.evaluationId)).eligible) return { done: "not_eligible", evaluationId: m.evaluationId, messageId: null };
      const g = await generateFollowUp(deps, m.evaluationId);
      return { done: g.autoSend ? "scheduled" : "waiting", evaluationId: m.evaluationId, messageId: g.messageId };
    },

    async run(key: string, over: Record<string, unknown> = {}) {
      w.book(caseByKey(key).contactId);
      return w.process((await w.receive(key, over)).id);
    },

    /** Keep calling deliver at the times it asks for, like the workflow does. */
    async deliverAll(messageId: string, limit = 20) {
      for (let i = 0; i < limit; i++) {
        const r = await deliver(deps, messageId);
        if (r.done) return r;
        clock.at = new Date(Math.max(clock.at.getTime(), Date.parse(r.waitUntil)));
      }
      throw new Error("deliver never finished");
    },

    evaluation: async (id: string | null) =>
      (await db.query<Record<string, unknown> & { status: string; review_reasons: string[] }>("select * from secondclose.evaluations where id = $1", [id]))[0],
    message: async (id: string | null) =>
      (await db.query<Record<string, unknown> & { status: string; status_reason: string | null; send_at: Date }>("select * from secondclose.messages where id = $1", [id]))[0],
    token: async (evaluationId: string | null) =>
      decrypt((await db.query<{ token_enc: string }>("select token_enc from secondclose.pages where evaluation_id = $1", [evaluationId]))[0].token_enc),
    count: async (table: string) => (await db.query<{ n: number }>(`select count(*)::int as n from secondclose.${table}`))[0].n,

    purchase(contactId: string, t: Partial<Transaction> = {}) {
      const list = ghl.transactions.get(contactId) ?? [];
      list.push({ id: `txn${list.length}${contactId}`, contactId, status: "succeeded", amount: 2497, amountRefunded: 0, currency: "USD",
        createdAt: new Date(CALL_START.getTime() + 20 * MIN).toISOString(), sourceType: "funnel", sourceName: "Checkout", description: "Elite In-Person Dog Training Package", ...t });
      ghl.transactions.set(contactId, list);
    },
  };
  return w;
}
export type World = Awaited<ReturnType<typeof createWorld>>;
