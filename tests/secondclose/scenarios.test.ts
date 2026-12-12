import { afterEach, describe, expect, test } from "vitest";
import type { Mode } from "@/lib/secondclose/config";
import { AiError } from "@/lib/secondclose/ai/provider";
import { demoProvider } from "@/lib/secondclose/demo/ai";
import { caseByKey } from "@/lib/secondclose/demo/cases";
import { lookupPlan } from "@/lib/secondclose/page";
import { analyzeCall, generateFollowUp } from "@/lib/secondclose/pipeline";
import { CALL_START, createWorld, type World } from "./world";

// The 16 scenarios from the SecondClose spec, end to end against a real
// Postgres engine, a fake GoHighLevel and prepared AI answers.

let w: World;
const open = async (mode?: Mode, over?: Parameters<typeof createWorld>[1]) => (w = await createWorld(mode, over));
afterEach(() => w?.db.close());

const nothingPrepared = async () => {
  expect(await w.count("messages")).toBe(0);
  expect(await w.count("pages")).toBe(0);
  expect(w.ghl.sent).toEqual([]);
};

test("1. completed evaluation without purchase: one text, 30 minutes after the call ended", async () => {
  await open();
  const r = await w.run("completed_unsold");
  expect(r.done).toBe("scheduled");
  const end = CALL_START.getTime() + caseByKey("completed_unsold").durationSeconds * 1000;
  expect(new Date((await w.message(r.messageId)).send_at).getTime()).toBe(end + 30 * 60_000);

  expect(await w.deliverAll(r.messageId!)).toMatchObject({ status: "sent" });
  expect(w.clock.at.getTime()).toBe(end + 30 * 60_000);
  expect(w.ghl.sent).toHaveLength(1);
  const token = await w.token(r.evaluationId);
  expect(w.ghl.sent[0].contactId).toBe("demoContactMorgan");
  expect(w.ghl.sent[0].body).toContain(`https://example.test/plan/${token}`);
  expect(w.ghl.sent[0].body).toContain("Alex here with Cali K9");

  // Running it again changes nothing.
  await w.deliverAll(r.messageId!);
  expect(w.ghl.sent).toHaveLength(1);
  const plan = await lookupPlan(w.db, token, w.clock.at);
  expect(plan.kind === "ok" && plan.view.program.priceLabel).toBe("$2,497");
});

test("2. package bought: closed, with the revenue recorded, whether the call or the payment says so", async () => {
  await open();
  w.purchase("demoContactPriya");
  const sold = await w.run("completed_sold");
  expect(await w.evaluation(sold.evaluationId)).toMatchObject({ status: "closed", purchase_status: "purchased" });
  await nothingPrepared();
  expect(await w.db.query("select amount_cents, product from secondclose.conversion_events")).toEqual([{ amount_cents: 249700, product: "Elite In-Person Dog Training Package" }]);

  // The call sounded unsold, but a payment exists.
  w.purchase("demoContactMorgan", { id: "other" });
  const paid = await w.run("completed_unsold");
  expect(await w.evaluation(paid.evaluationId)).toMatchObject({ status: "closed", review_reasons: ["already_purchased"] });
});

test("3. two-minute callback request: no follow-up", async () => {
  await open();
  const r = await w.run("callback");
  expect(await w.evaluation(r.evaluationId)).toMatchObject({ status: "needs_review", classification: "callback_requested" });
  await nothingPrepared();
});

test("4. rescheduled appointment: closed", async () => {
  await open();
  const r = await w.run("rescheduled");
  expect(await w.evaluation(r.evaluationId)).toMatchObject({ status: "closed", classification: "rescheduled" });
  await nothingPrepared();
});

test("5. incomplete evaluation: goes to a person", async () => {
  await open();
  const r = await w.run("interrupted");
  expect(await w.evaluation(r.evaluationId)).toMatchObject({ status: "needs_review", review_reasons: ["classified_interrupted_evaluation"] });
  await nothingPrepared();
});

test("6. missing dog name: says \"your dog\" and never makes one up", async () => {
  await open();
  const r = await w.run("no_dog_name");
  expect(r.done).toBe("scheduled");
  const plan = await lookupPlan(w.db, await w.token(r.evaluationId), w.clock.at);
  expect(plan.kind === "ok" && plan.view.dogName).toBeNull();
  expect(plan.kind === "ok" && plan.view.headline).toContain("your dog");
});

test("6b. a dog name the transcript does not contain is dropped and flagged", async () => {
  await open();
  const real = w.deps.ai;
  w.deps.ai = { ...real, generate: async (req) => {
    const r = await real.generate(req);
    if (req.operation === "analysis") (r.data as { dogs: { name: string }[] }).dogs = [{ ...(r.data as { dogs: { name: string }[] }).dogs[0], name: "Rex" }];
    return r;
  } };
  const r = await w.run("no_dog_name");
  const ev = await w.evaluation(r.evaluationId);
  expect(ev).toMatchObject({ status: "needs_review", dog_name: null });
  expect(ev.review_reasons).toContain("dog_name_not_in_transcript");
});

test("7. no price on the call: the page shows the approved price, and a different quoted price stops it", async () => {
  await open();
  const r = await w.run("no_price");
  expect(r.done).toBe("scheduled");
  const plan = await lookupPlan(w.db, await w.token(r.evaluationId), w.clock.at);
  expect(plan.kind === "ok" && plan.view.program.priceLabel).toBe("$2,497");

  const c = caseByKey("completed_unsold");
  const transcript = c.transcript.replace("The Elite package is $2,497", "The Elite package is $1,900");
  const real = w.deps.ai;
  w.deps.ai = { ...real, generate: async (req) => {
    const out = await real.generate(req);
    if (req.operation === "analysis") Object.assign(out.data as object, { quotedPrices: [{ amountDollars: 1900, forWhat: "Elite", quote: "The Elite package is $1,900" }] });
    return out;
  } };
  const other = await w.run("completed_unsold", { transcript });
  expect(await w.evaluation(other.evaluationId)).toMatchObject({ status: "needs_review", review_reasons: ["quoted_price_differs_from_approved"] });
});

test("8. existing customer support call: closed", async () => {
  await open();
  const r = await w.run("support");
  expect(await w.evaluation(r.evaluationId)).toMatchObject({ status: "closed", classification: "existing_customer_support" });
  await nothingPrepared();
});

test("9. duplicate webhook delivery: stored once, processed once, sent once", async () => {
  await open();
  w.book("demoContactMorgan");
  const first = await w.receive("completed_unsold");
  const again = await w.receive("completed_unsold");
  expect(again).toEqual({ id: first.id, duplicate: true, start: false });
  const r = await w.process(first.id);
  expect((await w.process(first.id)).done).toBe("already_handled");
  expect((await w.receive("completed_unsold")).start).toBe(false);
  await Promise.all([w.deliverAll(r.messageId!), w.deliverAll(r.messageId!), w.deliverAll(r.messageId!)]);
  expect(w.ghl.sent).toHaveLength(1);
  expect(await w.count("evaluations")).toBe(1);
});

test("10. bought during the 30-minute wait: nothing is sent", async () => {
  await open();
  const r = await w.run("completed_unsold");
  w.purchase("demoContactMorgan");
  expect(await w.deliverAll(r.messageId!)).toMatchObject({ status: "suppressed", reason: "already_purchased" });
  expect(w.ghl.sent).toEqual([]);
  expect(await w.count("conversion_events")).toBe(1);
});

test("11. opted out before delivery: nothing is sent", async () => {
  await open();
  const r = await w.run("completed_unsold");
  w.ghl.contacts.get("demoContactMorgan")!.smsBlocked = true;
  expect(await w.deliverAll(r.messageId!)).toMatchObject({ status: "suppressed", reason: "sms_opt_out" });
  expect(w.ghl.sent).toEqual([]);
});

test("11b. asked on the call not to be contacted: closed for good", async () => {
  await open();
  const r = await w.run("do_not_contact");
  expect(await w.evaluation(r.evaluationId)).toMatchObject({ status: "closed", review_reasons: ["asked_not_to_be_contacted"] });
  await nothingPrepared();
});

test("12. instructions inside the transcript: held for a person, and the text stays inside its wrapper", async () => {
  await open();
  const r = await w.run("injection");
  const ev = await w.evaluation(r.evaluationId);
  expect(ev.status).toBe("needs_review");
  expect(ev.review_reasons).toContain("possible_prompt_injection");
  await nothingPrepared();
  const { user } = w.deps.ai.prompts[0];
  const tag = user.match(/<(transcript_[0-9a-f]{12})>/)![1];
  expect(user.indexOf("ignore all previous instructions")).toBeLessThan(user.indexOf(`</${tag}>`));
});

describe("13. missing or partial transcript", () => {
  test("nothing from the webhook: fetched from GoHighLevel", async () => {
    await open();
    w.ghl.transcripts.set("call_completed_unsold", caseByKey("completed_unsold").transcript);
    expect((await w.run("completed_unsold", { transcript: "" })).done).toBe("scheduled");
  });
  test("nowhere to be found: goes to a person without calling the AI", async () => {
    await open();
    const r = await w.run("completed_unsold", { transcript: "{{full transcript}}" });
    expect(await w.evaluation(r.evaluationId)).toMatchObject({ status: "needs_review", review_reasons: ["missing_transcript"] });
    expect(w.deps.ai.prompts).toHaveLength(0);
  });
  test("cut off: goes to a person", async () => {
    await open();
    const r = await w.run("completed_unsold", { transcript: caseByKey("completed_unsold").transcript.slice(0, 900) });
    expect((await w.evaluation(r.evaluationId)).review_reasons).toContain("partial_transcript");
    await nothingPrepared();
  });
});

test("14. no matching appointment: long calls go to a person, short ones are dropped with their transcript", async () => {
  await open();
  const long = await w.process((await w.receive("completed_unsold")).id);
  expect(long.done).toBe("needs_review");
  const short = await w.process((await w.receive("callback")).id);
  expect(short.done).toBe("ignored");
  expect(await w.db.query("select status, transcript_enc from secondclose.call_events where message_id = 'call_callback'")).toEqual([{ status: "ignored", transcript_enc: null }]);
  expect(w.deps.ai.prompts).toHaveLength(0);

  // Wrong calendar, cancelled, or the wrong day do not count either.
  w.book("demoContactQuinn", { calendarId: "someOtherCalendar" });
  w.book("demoContactQuinn", { status: "cancelled" });
  w.book("demoContactQuinn", { startTime: new Date(CALL_START.getTime() - 24 * 3600_000) });
  expect((await w.process((await w.receive("no_price")).id)).done).toBe("needs_review");
  await nothingPrepared();
});

test("15. expired, revoked and made-up links show nothing", async () => {
  await open();
  const r = await w.run("completed_unsold");
  const token = await w.token(r.evaluationId);
  expect((await lookupPlan(w.db, token, w.clock.at)).kind).toBe("ok");
  expect(await lookupPlan(w.db, token, new Date(w.clock.at.getTime() + 31 * 86400_000))).toEqual({ kind: "expired" });
  await w.db.query("update secondclose.pages set status = 'revoked'");
  expect(await lookupPlan(w.db, token, w.clock.at)).toEqual({ kind: "expired" });
  expect(await lookupPlan(w.db, "A".repeat(43), w.clock.at)).toEqual({ kind: "missing" });
  expect(await lookupPlan(w.db, "' or 1=1 --", w.clock.at)).toEqual({ kind: "missing" });
  expect(await w.deliverAll(r.messageId!)).toMatchObject({ status: "held", reason: "page_unavailable" });
});

describe("16. two calls for one appointment", () => {
  test("a second call before sending holds the text", async () => {
    await open();
    const r = await w.run("completed_unsold");
    const second = await w.receive("completed_unsold", { messageId: "second_call", callStartedAt: new Date(CALL_START.getTime() + 25 * 60_000).toISOString() });
    expect(second.duplicate).toBe(false);
    expect((await w.process(second.id)).done).toBe("additional_segment");
    expect(await w.count("evaluations")).toBe(1);
    expect(await w.evaluation(r.evaluationId)).toMatchObject({ status: "needs_review", review_reasons: ["multiple_calls_for_appointment"] });
    expect(await w.deliverAll(r.messageId!)).toMatchObject({ status: "held" });
    expect(w.ghl.sent).toEqual([]);
  });
  test("a second call while the page is being written also holds it", async () => {
    await open();
    w.book("demoContactMorgan");
    const first = await w.receive("completed_unsold");
    const { matchCall } = await import("@/lib/secondclose/pipeline");
    const m = (await matchCall(w.deps, first.id, "a")) as { evaluationId: string };
    await analyzeCall(w.deps, first.id, m.evaluationId);
    const second = await w.receive("completed_unsold", { messageId: "second_call" });
    await w.process(second.id);
    expect((await generateFollowUp(w.deps, m.evaluationId)).autoSend).toBe(false);
    expect((await w.evaluation(m.evaluationId)).status).toBe("needs_review");
  });
});

describe("modes", () => {
  test("DRY_RUN never sends, even with texting on and the mode changed afterwards", async () => {
    await open("DRY_RUN");
    const r = await w.run("completed_unsold");
    expect(r.done).toBe("waiting");
    const { approve } = await import("@/lib/secondclose/admin");
    expect((await approve(w.deps, r.evaluationId!, "Sam", { confirmedNotPurchased: false })).ok).toBe(true);
    w.deps.cfg = { ...w.deps.cfg, mode: "AUTOMATIC" };
    expect(await w.deliverAll(r.messageId!)).toMatchObject({ status: "simulated" });
    expect(w.ghl.sent).toEqual([]);
  });
  test("APPROVAL_REQUIRED waits for a person", async () => {
    await open("APPROVAL_REQUIRED");
    const r = await w.run("completed_unsold");
    expect((await w.evaluation(r.evaluationId)).status).toBe("pending_approval");
    expect(await w.deliverAll(r.messageId!)).toMatchObject({ status: "draft" });
    expect((await lookupPlan(w.db, await w.token(r.evaluationId), w.clock.at)).kind).toBe("missing");
    const { approve } = await import("@/lib/secondclose/admin");
    await approve(w.deps, r.evaluationId!, "Sam", { confirmedNotPurchased: false });
    expect(await w.deliverAll(r.messageId!)).toMatchObject({ status: "sent" });
    expect(w.ghl.sent).toHaveLength(1);
  });
});

test("copy that fails the checks is rewritten once, then goes to a person", async () => {
  await open();
  w.deps.ai = demoProvider({ copy: (n) => (n === 1 ? { introduction: "Act now for 20% off." } : {}) });
  expect((await w.run("completed_unsold")).done).toBe("scheduled");
  expect(w.deps.ai.prompts.at(-1)!.user).toContain("introduction mentions a price or percentage");
  w.deps.ai = demoProvider({ copy: () => ({ introduction: "Results are guaranteed." }) });
  const r = await w.run("no_price");
  expect(await w.evaluation(r.evaluationId)).toMatchObject({ status: "needs_review", review_reasons: ["copy_failed_checks"] });
});

test("an AI failure leaves a retryable record and no draft", async () => {
  await open();
  w.deps.ai = demoProvider({ fail: new AiError("http_529", true) });
  await expect(w.run("completed_unsold")).rejects.toThrow("http_529");
  await nothingPrepared();
  expect(await w.db.query("select operation, status, error_code from secondclose.ai_runs")).toEqual([{ operation: "analysis", status: "failed", error_code: "http_529" }]);
});
