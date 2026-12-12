import { afterEach, expect, test } from "vitest";
import { GhlError } from "@/lib/secondclose/ghl";
import { checkDelivery, deliver } from "@/lib/secondclose/followup";
import { createWorld, type World } from "./world";

let w: World;
afterEach(() => w?.db.close());

async function ready(over: Parameters<typeof createWorld>[1] = {}) {
  w = await createWorld("AUTOMATIC", over);
  const r = await w.run("completed_unsold");
  return r.messageId!;
}

test("GoHighLevel timed out but did send: found by its link, not sent twice", async () => {
  const id = await ready();
  w.ghl.onSend = () => "deliver_but_time_out";
  expect(await w.deliverAll(id)).toMatchObject({ status: "sent", reason: "reconciled" });
  expect(w.ghl.sent).toHaveLength(1);
});

test("timed out and did not send: tried once more, only after two checks and five minutes", async () => {
  const id = await ready();
  let tries = 0;
  const at: number[] = [];
  w.ghl.onSend = () => { at.push(w.clock.at.getTime()); return ++tries === 1 ? { kind: "ambiguous", reason: "timeout" } : (undefined as never); };
  expect(await w.deliverAll(id)).toMatchObject({ status: "sent" });
  expect(tries).toBe(2);
  expect(at[1] - at[0]).toBeGreaterThanOrEqual(5 * 60_000);
  expect(w.ghl.sent).toHaveLength(1);
});

test("never lands: gives up after two attempts", async () => {
  const id = await ready();
  let tries = 0;
  w.ghl.onSend = () => { tries++; return { kind: "ambiguous", reason: "timeout" }; };
  expect(await w.deliverAll(id)).toMatchObject({ status: "failed", reason: "not_found_after_attempts" });
  expect(tries).toBe(2);
});

test("can't look it up: stays unclear for a person and is never resent", async () => {
  const id = await ready();
  w.ghl.onSend = () => "deliver_but_time_out";
  w.ghl.failWith.findSms = new GhlError("messages", 401);
  expect(await w.deliverAll(id)).toMatchObject({ status: "ambiguous", reason: "could_not_verify" });
  expect(w.ghl.sent).toHaveLength(1);
});

test("a worker that died mid-send is reconciled, not repeated", async () => {
  const id = await ready();
  w.minutesAfterStart(60);
  await w.db.query("update secondclose.messages set status = 'sending', claimed_at = $2, attempts = 1 where id = $1", [id, w.clock.at.toISOString()]);
  w.ghl.sent.push({ contactId: "demoContactMorgan", body: `.../plan/${await w.token((await w.message(id)).evaluation_id as string)}`, messageId: "already" });
  expect(await w.deliverAll(id)).toMatchObject({ status: "sent", reason: "reconciled" });
  expect(w.ghl.sent).toHaveLength(1);
});

test("rejected outright: recorded as not sent", async () => {
  const id = await ready();
  w.ghl.onSend = () => ({ kind: "rejected", status: 422 });
  expect(await w.deliverAll(id)).toMatchObject({ status: "failed", reason: "rejected_422" });
});

test("a failed check before sending throws, so the workflow retries and never guesses", async () => {
  const id = await ready();
  w.minutesAfterStart(50);
  w.ghl.failWith.getContact = new GhlError("contact", 503);
  await expect(deliver(w.deps, id)).rejects.toThrow();
  expect((await w.message(id)).status).toBe("scheduled");
  expect(w.ghl.sent).toEqual([]);
});

test("purchases can't be read: held, not sent", async () => {
  const id = await ready();
  w.ghl.failWith.getTransactions = new GhlError("transactions", 401);
  expect(await w.deliverAll(id)).toMatchObject({ status: "held", reason: "purchase_status_unknown" });
});

test.each<[string, () => Promise<void>, string]>([
  ["texting is switched off", async () => void (await w.db.query("update secondclose.settings set value = 'false'::jsonb")), "outbound_disabled"],
  ["not a test contact outside production", async () => void (w.deps.cfg = { ...w.deps.cfg, testContactIds: [] }), "not_a_test_contact"],
  ["no phone number", async () => void (w.ghl.contacts.get("demoContactMorgan")!.hasPhone = false), "no_phone_number"],
  ["a suppression tag", async () => { w.deps.cfg = { ...w.deps.cfg, suppressTags: ["no-text"] }; w.ghl.contacts.get("demoContactMorgan")!.tags = ["no-text"]; }, "suppressed_by_tag"],
])("%s: nothing is sent", async (_, arrange, reason) => {
  const id = await ready();
  await arrange();
  expect(await w.deliverAll(id)).toMatchObject({ reason });
  expect(w.ghl.sent).toEqual([]);
});

test("a late call waits for morning in the customer's own timezone", async () => {
  w = await createWorld();
  w.ghl.contacts.get("demoContactMorgan")!.timezone = "America/New_York";
  // 5:30pm Pacific is 8:30pm in New York.
  w.book("demoContactMorgan", { startTime: new Date("2026-12-15T01:15:00Z") });
  w.clock.at = new Date("2026-12-15T01:30:00Z");
  const r = await w.process((await w.receive("completed_unsold", { callStartedAt: "2026-12-15T01:15:00Z" })).id);
  await w.deliverAll(r.messageId!);
  expect(w.clock.at.toISOString()).toBe("2026-12-15T14:00:00.000Z"); // 9am Eastern
  expect(w.ghl.sent).toHaveLength(1);
});

test("too old to be a follow-up: held", async () => {
  const id = await ready();
  w.minutesAfterStart(26 * 60);
  expect(await deliver(w.deps, id)).toMatchObject({ status: "held", reason: "too_long_after_call" });
});

test("the same person is not texted again within two weeks", async () => {
  const id = await ready();
  await w.deliverAll(id);
  const later = new Date("2026-12-16T20:00:00Z");
  w.book("demoContactMorgan", { startTime: later });
  w.clock.at = new Date(later.getTime() + 15 * 60_000);
  const r = await w.process((await w.receive("completed_unsold", { messageId: "another_call", callStartedAt: later.toISOString() })).id);
  expect(await w.deliverAll(r.messageId!)).toMatchObject({ status: "held", reason: "recent_follow_up" });
  expect(w.ghl.sent).toHaveLength(1);
});

test("delivery status is stored", async () => {
  const id = await ready();
  await w.deliverAll(id);
  expect(await checkDelivery(w.deps, id)).toBe(true);
  expect((await w.message(id)).provider_status).toBe("delivered");
});
