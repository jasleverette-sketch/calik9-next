import { afterEach, expect, test } from "vitest";
import * as admin from "@/lib/secondclose/admin";
import { AiError } from "@/lib/secondclose/ai/provider";
import { demoProvider } from "@/lib/secondclose/demo/ai";
import { DEMO_SALESPERSON } from "@/lib/secondclose/demo/cases";
import { deleteEvaluation, runMaintenance } from "@/lib/secondclose/maintenance";
import { lookupPlan, recordEngagement } from "@/lib/secondclose/page";
import { latestAnalysis, markFailed } from "@/lib/secondclose/pipeline";
import { createWorld, type World } from "./world";

let w: World;
afterEach(() => w?.db.close());
const copyOf = async (id: string) => (await admin.getDetail(w.db, id))!.content.data;
const no = { confirmedNotPurchased: false };

test("the public page never contains internal notes, ids or scores", async () => {
  w = await createWorld();
  const r = await w.run("completed_unsold");
  const plan = await lookupPlan(w.db, await w.token(r.evaluationId), w.clock.at);
  const seen = JSON.stringify(plan).toLowerCase();
  const a = (await latestAnalysis(w.db, r.evaluationId!))!;
  for (const secret of [...a.internalObjections, a.classificationReason, "demoContactMorgan", DEMO_SALESPERSON.id, r.evaluationId!, "confidence", "objection", "contentTags", "leash_reactivity", "0.94"])
    expect(seen).not.toContain(secret.toLowerCase());
});

test("the copywriter is never given objections, evidence or confidence", async () => {
  w = await createWorld();
  await w.run("completed_unsold");
  const copyPrompt = w.deps.ai.prompts.find((p) => p.operation === "copy")!.user;
  for (const s of ["stretch right now", "weigh in", "internalObjections", "confidence", "demoContactMorgan"]) expect(copyPrompt).not.toContain(s);
});

test("no transcript is kept after analysis, and none reaches the error log", async () => {
  w = await createWorld();
  await w.run("completed_unsold");
  expect(await w.db.query("select 1 from secondclose.call_events where transcript_enc is not null")).toEqual([]);
});

test("editing: checked like AI copy, needs approving again, and keeps the same link", async () => {
  w = await createWorld("APPROVAL_REQUIRED");
  const { evaluationId, messageId } = await w.run("completed_unsold");
  const id = evaluationId!;
  const copy = await copyOf(id);
  const bad = await admin.edit(w.deps, id, "Sam", { ...copy, introduction: "I can do it for $1,000." });
  expect(bad).toMatchObject({ ok: false });
  expect(bad.message).toContain("price");

  const before = await w.token(id);
  await admin.approve(w.deps, id, "Sam", no);
  expect((await admin.edit(w.deps, id, "Sam", { ...copy, headline: "Quiet walks with Biscuit" })).ok).toBe(true);
  expect((await w.message(messageId)).status).toBe("draft");
  expect(await w.token(id)).toBe(before);
  expect(await w.deliverAll(messageId!)).toMatchObject({ status: "draft" });
  await admin.approve(w.deps, id, "Sam", no);
  await w.deliverAll(messageId!);
  const plan = await lookupPlan(w.db, before, w.clock.at);
  expect(plan.kind === "ok" && plan.view.headline).toBe("Quiet walks with Biscuit");
  // After sending, an edit updates the live page without another text.
  await admin.edit(w.deps, id, "Sam", { ...copy, headline: "Biscuit's calmer walks" });
  expect((await lookupPlan(w.db, before, w.clock.at)).kind).toBe("ok");
  expect(w.ghl.sent).toHaveLength(1);
});

test("suppressing cancels the text and turns off the page", async () => {
  w = await createWorld();
  const { evaluationId, messageId } = await w.run("completed_unsold");
  expect((await admin.suppress(w.deps, evaluationId!, "Sam")).ok).toBe(true);
  expect(await w.deliverAll(messageId!)).toMatchObject({ status: "suppressed" });
  expect((await lookupPlan(w.db, await w.token(evaluationId), w.clock.at)).kind).toBe("expired");
  expect((await admin.approve(w.deps, evaluationId!, "Sam", no)).ok).toBe(false);
});

test("turning a page off holds its text, and approving again issues a new link", async () => {
  w = await createWorld();
  const { evaluationId, messageId } = await w.run("completed_unsold");
  const old = await w.token(evaluationId);
  await admin.revokePage(w.deps, evaluationId!, "Sam");
  expect((await w.message(messageId)).status).toBe("held");
  await admin.approve(w.deps, evaluationId!, "Sam", no);
  await w.deliverAll(messageId!);
  const fresh = await w.token(evaluationId);
  expect(fresh).not.toBe(old);
  expect(w.ghl.sent[0].body).toContain(fresh);
  expect((await lookupPlan(w.db, old, w.clock.at)).kind).toBe("missing");
});

test("unknown purchase status needs a person's word, and a real purchase can't be overridden", async () => {
  w = await createWorld("APPROVAL_REQUIRED");
  w.purchase("demoContactMorgan", { description: "Payment for invoice 9", sourceName: "Invoice" });
  const { evaluationId: id } = await w.run("completed_unsold");
  expect(await w.evaluation(id)).toMatchObject({ status: "needs_review", review_reasons: ["purchase_status_unknown"] });
  expect((await admin.generate(w.deps, id!, "Sam", {})).ok).toBe(true);
  expect((await admin.approve(w.deps, id!, "Sam", no)).ok).toBe(false);
  const ok = await admin.approve(w.deps, id!, "Sam", { confirmedNotPurchased: true });
  expect(await w.deliverAll(ok.start!.id)).toMatchObject({ status: "sent" });

  w.purchase("demoContactQuinn");
  const sold = await w.run("no_price");
  expect((await admin.generate(w.deps, sold.evaluationId!, "Sam", {})).ok).toBe(false);
  const dnc = await w.run("do_not_contact");
  expect((await admin.generate(w.deps, dnc.evaluationId!, "Sam", {})).message).toContain("asked not to be contacted");
});

test("a person can name the salesperson the call left unclear", async () => {
  w = await createWorld("APPROVAL_REQUIRED");
  const { evaluationId: id } = await w.run("completed_unsold", { salespersonId: "someoneNew1" });
  expect((await w.evaluation(id)).review_reasons).toContain("salesperson_unknown");
  expect((await admin.generate(w.deps, id!, "Sam", {})).message).toContain("salesperson");
  expect((await admin.generate(w.deps, id!, "Sam", { salespersonId: DEMO_SALESPERSON.id })).ok).toBe(true);
});

test("retrying failed processing picks up where it stopped", async () => {
  w = await createWorld("APPROVAL_REQUIRED");
  const good = w.deps.ai;
  w.deps.ai = demoProvider({ fail: new AiError("http_529", true) });
  w.book("demoContactMorgan");
  const call = await w.receive("completed_unsold");
  await expect(w.process(call.id)).rejects.toThrow();
  const [{ id }] = await w.db.query<{ id: string }>("select id from secondclose.evaluations");
  await markFailed(w.deps, call.id, id);
  w.deps.ai = good;
  const r = await admin.retry(w.deps, id, "Sam");
  expect(r.start).toEqual({ workflow: "call", id: call.id });
  expect((await w.process(call.id)).done).toBe("waiting");
  expect(await w.evaluation(id)).toMatchObject({ status: "pending_approval" });
  expect(await w.count("evaluations")).toBe(1);
  expect((await admin.retry(w.deps, id, "Sam")).ok).toBe(false);
});

test("interactions are recorded once per visit, and junk is ignored", async () => {
  w = await createWorld();
  const r = await w.run("completed_unsold");
  const token = await w.token(r.evaluationId);
  const send = (o: object) => recordEngagement(w.db, { token, session: "visit-12345", type: "page_view", value: "", ...o }, w.clock.at);
  expect(await send({})).toBe(true);
  expect(await send({})).toBe(false);
  expect(await send({ type: "next_step", value: "ready" })).toBe(true);
  for (const bad of [{ type: "next_step", value: "<script>" }, { type: "nope" }, { token: "x" }, { session: "a b" }, { value: "extra" }]) expect(await send(bad)).toBe(false);
  const [row] = await admin.listEvaluations(w.db);
  expect(row).toMatchObject({ views: 1, next_step: "ready" });
});

test("maintenance clears transcripts, records later purchases and deletes old records", async () => {
  w = await createWorld();
  const r = await w.run("completed_unsold");
  await w.deliverAll(r.messageId!);
  await w.db.query("update secondclose.evaluations set created_at = $1", [w.clock.at.toISOString()]);
  const late = await w.receive("no_price"); // arrived, never processed
  w.purchase("demoContactMorgan", { createdAt: new Date(w.clock.at.getTime() + 86400_000).toISOString() });
  w.clock.at = new Date(w.clock.at.getTime() + 26 * 3600_000);
  const day1 = await runMaintenance(w.deps);
  expect(day1).toMatchObject({ transcriptsCleared: 1, deleted: 0, purchasesChecked: 1, stuckCalls: [late.id] });
  expect((await admin.listEvaluations(w.db))[0].revenue_cents).toBe(249700);

  w.clock.at = new Date(w.clock.at.getTime() + 181 * 86400_000);
  expect((await runMaintenance(w.deps)).deleted).toBe(1);
  expect(await w.count("messages")).toBe(0);
  expect(await w.count("call_events")).toBe(0);
});

test("deleting a record erases the person, and a late redelivery does not bring it back", async () => {
  w = await createWorld();
  const r = await w.run("completed_unsold");
  await deleteEvaluation(w.db, r.evaluationId!);
  for (const t of ["evaluations", "analyses", "generated_content", "pages", "messages", "ai_runs"]) expect(await w.count(t)).toBe(0);
  expect(await w.db.query("select contact_id, message_id, transcript_enc, status from secondclose.call_events")).toEqual([{ contact_id: "", message_id: null, transcript_enc: null, status: "deleted" }]);
  expect((await w.receive("completed_unsold")).start).toBe(false);
  expect(await w.deliverAll(r.messageId!)).toMatchObject({ status: "suppressed", reason: "deleted" });
});
