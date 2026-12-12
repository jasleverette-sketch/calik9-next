import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getConfig } from "@/lib/secondclose/config";
import { migrate, openPglite, type Db } from "@/lib/secondclose/db";
import { authorized, describeShape, normalize, parseBody } from "@/lib/secondclose/webhook";

const start = vi.hoisted(() => vi.fn(async () => ({ runId: "run_1" })));
vi.mock("workflow/api", () => ({ start }));
vi.mock("@/workflows/secondclose", () => ({ processCallWorkflow: "processCallWorkflow" }));

const LOC = getConfig().locationId;
const good = { customData: { locationId: LOC, contactId: "contact12345", messageId: "message12345", callDuration: "12:10", callEndedAt: "2026-12-14 12:30:00", transcript: "Speaker 1: \"Hi\"\nSpeaker 2: hello" } };

test("standard fields, custom fields and form posts all map to one shape", () => {
  const cfg = getConfig();
  const n = normalize(good, cfg);
  expect(n).toMatchObject({ ok: true, call: { callKey: "msg:message12345", durationSeconds: 730, endedAtSource: "webhook", transcript: good.customData.transcript } });
  expect(n.ok && n.call.endedAt?.toISOString()).toBe("2026-12-14T20:30:00.000Z"); // Pacific
  expect(n.ok && n.call.startedAt?.toISOString()).toBe("2026-12-14T20:17:50.000Z");

  expect(normalize({ location: { id: LOC }, contact_id: "contact12345", duration: 600, start_time: "2026-12-14T20:00:00Z" }, cfg))
    .toMatchObject({ ok: true, call: { messageId: null, endedAtSource: "computed", transcript: null } });
  const form = parseBody(new URLSearchParams({ locationId: LOC, contactId: "contact12345", messageId: "message12345" }).toString(), "application/x-www-form-urlencoded");
  expect(normalize(form!, cfg).ok).toBe(true);
});

test.each([
  ["another company's location", { ...good.customData, locationId: "someoneElse123" }, "unexpected_location"],
  ["no location", { ...good.customData, locationId: "{{location.id}}" }, "missing_location_id"],
  ["no contact", { ...good.customData, contactId: "" }, "missing_contact_id"],
  ["a contact id that is not an id", { ...good.customData, contactId: "x'; drop table--" }, "missing_contact_id"],
  ["nothing to tell calls apart", { locationId: LOC, contactId: "contact12345" }, "unidentifiable_call"],
])("rejects %s", (_, customData, reason) => {
  expect(normalize({ customData }, getConfig())).toEqual({ ok: false, reason });
});

test("without a message id, a redelivery still gets the same key", () => {
  const { messageId, ...rest } = good.customData;
  expect(messageId).toBeTruthy();
  const key = (d: object) => { const n = normalize({ customData: d }, getConfig()); return n.ok && n.call.callKey; };
  expect(key(rest)).toBe(key({ ...rest, transcript: "slightly different text" }));
  expect(key(rest)).not.toBe(key({ ...rest, callEndedAt: "2026-12-14 15:00:00" }));
});

test("captured shapes hold field names and types, never values", () => {
  const s = JSON.stringify(describeShape({ phone: "+14085551234", customData: good.customData, tags: ["vip"], n: 5 }));
  for (const v of ["4085551234", LOC, "contact12345", "Speaker", "vip"]) expect(s).not.toContain(v);
  expect(s).toContain("callDuration");
});

test("the secret is required, and an unset secret means closed", () => {
  const cfg = { ...getConfig(), webhookSecret: "right" };
  expect(authorized(new Headers({ "x-secondclose-secret": "right" }), cfg)).toBe(true);
  expect(authorized(new Headers({ authorization: "Bearer right" }), cfg)).toBe(true);
  expect(authorized(new Headers({ "x-secondclose-secret": "wrong" }), cfg)).toBe(false);
  expect(authorized(new Headers(), { ...cfg, webhookSecret: "" })).toBe(false);
});

// ---------- The route itself ----------

let db: Db;
let log: string[] = [];
beforeEach(async () => {
  process.env.SECONDCLOSE_WEBHOOK_SECRET = "test-secret";
  db = await openPglite();
  await migrate(db);
  (globalThis as Record<string, unknown>).__secondcloseDb = Promise.resolve(db);
  start.mockClear();
  log = [];
  for (const m of ["log", "error", "warn", "info"] as const) vi.spyOn(console, m).mockImplementation((...a) => void log.push(a.join(" ")));
});
afterEach(async () => {
  vi.restoreAllMocks();
  delete process.env.SECONDCLOSE_INSPECT_PAYLOADS;
  delete (globalThis as Record<string, unknown>).__secondcloseDb;
  await db.close();
});

async function post(body: string, headers: Record<string, string> = { "x-secondclose-secret": "test-secret" }) {
  const { POST } = await import("@/app/api/secondclose/transcript/route");
  const r = await POST(new Request("http://x/api/secondclose/transcript", { method: "POST", body, headers: { "content-type": "application/json", ...headers } }));
  return { status: r.status, body: await r.json() };
}

test("accepts once, acknowledges repeats, and starts one workflow with only an id", async () => {
  expect(await post(JSON.stringify(good))).toEqual({ status: 202, body: { ok: true, duplicate: false } });
  expect(await post(JSON.stringify(good))).toEqual({ status: 200, body: { ok: true, duplicate: true } });
  const rows = await db.query<{ id: string; transcript_enc: string; delivery_count: number }>("select id, transcript_enc, delivery_count from secondclose.call_events");
  expect(rows).toHaveLength(1);
  expect(rows[0].delivery_count).toBe(2);
  expect(rows[0].transcript_enc).not.toContain("Speaker");
  expect(start.mock.calls).toEqual([["processCallWorkflow", [rows[0].id]]]);
});

test("refuses bad secrets, bad JSON, other locations and huge bodies, and stores nothing", async () => {
  expect((await post(JSON.stringify(good), {})).status).toBe(401);
  expect((await post("{not json")).status).toBe(400);
  expect((await post(JSON.stringify({ customData: { ...good.customData, locationId: "someoneElse123" } }))).status).toBe(403);
  expect((await post(JSON.stringify({ customData: { ...good.customData, transcript: "x".repeat(2_200_000) } }))).status).toBe(413);
  expect(await db.query("select 1 from secondclose.call_events")).toEqual([]);
  expect(start).not.toHaveBeenCalled();
});

test("inspection stores the shape only when switched on, and nothing is ever logged", async () => {
  await post(JSON.stringify(good));
  expect(await db.query("select 1 from secondclose.webhook_shapes")).toEqual([]);
  process.env.SECONDCLOSE_INSPECT_PAYLOADS = "true";
  await post(JSON.stringify(good));
  const [s] = await db.query<{ shape: unknown }>("select shape from secondclose.webhook_shapes");
  expect(s.shape).toMatchObject({ customData: { transcript: expect.stringMatching(/^string\(\d+, text\)$/) } });
  await db.close();
  expect((await post(JSON.stringify(good))).status).toBe(503);
  expect(log.join("\n")).not.toMatch(/Speaker|contact12345|message12345/);
  db = await openPglite();
});
