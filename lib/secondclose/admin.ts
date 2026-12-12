import { checkCopy, tidyCopy } from "./ai/guards";
import { CopySchema, type Analysis, type Copy } from "./ai/schemas";
import { encrypt, hashToken, newPageToken } from "./crypto";
import type { Db } from "./db";
import type { Deps } from "./deps";
import { audit } from "./errors";
import { outboundEnabled } from "./followup";
import { programById } from "./knowledge";
import { generateFollowUp, getEvaluation, internalNotes, latestAnalysis, saveContent, type EvaluationRow } from "./pipeline";
import { refreshPurchases } from "./purchase-check";
import type { EvaluationStatus, MessageStatus } from "./types";

// Everything the staff dashboard reads and does. The pages and server actions
// on top only check sign-in and draw the result.

export type ActionResult = { ok: boolean; message: string; start?: { workflow: "call" | "message"; id: string } };
const no = (message: string): ActionResult => ({ ok: false, message });
const yes = (message: string, start?: ActionResult["start"]): ActionResult => ({ ok: true, message, start });

const UNSENT: MessageStatus[] = ["draft", "scheduled", "held", "failed", "simulated"];

// ---------- Reading ----------

export type ListRow = {
  id: string; customer_first_name: string | null; customer_last_initial: string | null; dog_name: string | null; salesperson_name: string | null;
  at: Date; classification: string | null; program_id: string | null; status: EvaluationStatus; mode: string; purchase_status: string;
  review_reasons: string[]; message_status: MessageStatus | null; provider_status: string | null; views: number; cta_clicks: number;
  next_step: string | null; revenue_cents: number;
};

const LIST = `
  select e.id, e.customer_first_name, e.customer_last_initial, e.dog_name, e.salesperson_name, coalesce(e.appointment_start, e.call_ended_at, e.created_at) as at,
    e.classification, e.program_id, e.status, e.mode, e.purchase_status, e.review_reasons, m.status as message_status, m.provider_status,
    (select count(distinct g.session_id)::int from secondclose.engagement_events g where g.page_id = p.id and g.type = 'page_view') as views,
    (select count(*)::int from secondclose.engagement_events g where g.page_id = p.id and g.type in ('primary_cta','secondary_cta')) as cta_clicks,
    (select g.value from secondclose.engagement_events g where g.page_id = p.id and g.type = 'next_step' order by g.created_at desc limit 1) as next_step,
    (select coalesce(sum(c.amount_cents), 0)::int from secondclose.conversion_events c where c.evaluation_id = e.id) as revenue_cents
  from secondclose.evaluations e
  left join secondclose.messages m on m.evaluation_id = e.id
  left join secondclose.pages p on p.evaluation_id = e.id`;

export async function listEvaluations(db: Db, limit = 200): Promise<ListRow[]> {
  return db.query<ListRow>(`${LIST} order by e.created_at desc limit $1`, [limit]);
}

export type FailedCall = { id: string; created_at: Date; code: string | null };

export async function overview(db: Db) {
  const [outbound, failedCalls, shapes] = await Promise.all([
    outboundEnabled(db),
    // Calls that failed before they could be matched to an evaluation.
    db.query<FailedCall>(
      `select c.id, c.created_at, (select x.code from secondclose.processing_errors x where x.call_event_id = c.id order by x.created_at desc limit 1) as code
       from secondclose.call_events c where c.status = 'failed' and c.evaluation_id is null order by c.created_at desc limit 20`),
    db.query<{ id: string; shape: unknown; accepted: boolean; reason: string | null; created_at: Date }>(
      "select * from secondclose.webhook_shapes order by created_at desc limit 5"),
  ]);
  return { outbound, failedCalls, shapes };
}

export async function getDetail(db: Db, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.query<ListRow>(`${LIST} where e.id = $1`, [id]);
  const ev = await getEvaluation(db, id);
  if (!row || !ev) return null;
  const [analysis, [content], [page], [message], events, conversions, errors, calls, log, confidence] = await Promise.all([
    latestAnalysis(db, id),
    db.query<{ data: Copy; source: string; version: number; created_by: string | null; created_at: Date }>(
      "select c.* from secondclose.pages p join secondclose.generated_content c on c.id = p.content_id where p.evaluation_id = $1", [id]),
    db.query<{ status: string; expires_at: Date }>("select status, expires_at from secondclose.pages where evaluation_id = $1", [id]),
    db.query<{
      id: string; status: MessageStatus; body: string; dry_run: boolean; send_at: Date; approved_by: string | null; approved_at: Date | null;
      provider_status: string | null; status_reason: string | null; sent_at: Date | null;
    }>("select * from secondclose.messages where evaluation_id = $1", [id]),
    db.query<{ type: string; value: string; created_at: Date }>(
      "select g.type, g.value, g.created_at from secondclose.engagement_events g join secondclose.pages p on p.id = g.page_id where p.evaluation_id = $1 order by g.created_at desc limit 100", [id]),
    db.query<{ amount_cents: number; product: string; occurred_at: Date }>("select * from secondclose.conversion_events where evaluation_id = $1 order by occurred_at", [id]),
    db.query<{ stage: string; code: string; retryable: boolean; resolved_at: Date | null; created_at: Date }>(
      "select * from secondclose.processing_errors where evaluation_id = $1 order by created_at desc limit 20", [id]),
    db.query<{ segment_index: number; duration_seconds: number | null; ended_at: Date | null; ended_at_source: string | null; status: string }>(
      "select * from secondclose.call_events where evaluation_id = $1 order by segment_index", [id]),
    db.query<{ actor: string; action: string; detail: string | null; created_at: Date }>(
      "select * from secondclose.audit_log where evaluation_id = $1 order by created_at desc limit 30", [id]),
    db.query<{ confidence: number | null }>("select confidence from secondclose.evaluations where id = $1", [id]),
  ]);
  return { row, ev, analysis, content, page, message, events, conversions, errors, calls, log, confidence: confidence[0]?.confidence ?? null };
}
export type Detail = NonNullable<Awaited<ReturnType<typeof getDetail>>>;

// ---------- Doing ----------

/** Outcomes no one can override from the dashboard. */
function blocked(ev: EvaluationRow, analysis: Analysis | null): string | null {
  if (ev.classification === "do_not_contact" || analysis?.askedNotToBeContacted) return "This person asked not to be contacted.";
  if (ev.purchase_status === "purchased" || ev.classification === "completed_sold") return "This person already bought a training package.";
  return null;
}

const messageOf = async (db: Db, id: string) =>
  (await db.query<{ id: string; status: MessageStatus; dry_run: boolean }>("select id, status, dry_run from secondclose.messages where evaluation_id = $1", [id]))[0];

export async function approve(deps: Deps, id: string, actor: string, opts: { confirmedNotPurchased: boolean }): Promise<ActionResult> {
  const { db, cfg, now } = deps;
  if (!(await getEvaluation(db, id))) return no("That evaluation no longer exists.");
  const purchase = await refreshPurchases(deps, id); // what we knew earlier may be out of date
  const ev = await getEvaluation(db, id);
  const stop = blocked(ev, await latestAnalysis(db, id));
  if (stop) return no(stop);
  if (purchase !== "none" && !opts.confirmedNotPurchased) return no("Check in GoHighLevel that they have not bought this training, then tick the box.");

  return db.tx(async (t) => {
    await t.query("select id from secondclose.evaluations where id = $1 for update", [id]);
    const m = await messageOf(t, id);
    if (!m) return no("There is no draft to approve yet.");
    if (m.status === "scheduled") return no("Already approved.");
    if (!UNSENT.includes(m.status)) return no("This text has already gone out or is being sent.");

    const [page] = await t.query<{ status: string; expires_at: Date }>("select status, expires_at from secondclose.pages where evaluation_id = $1", [id]);
    if (page.status === "revoked" || new Date(page.expires_at) <= now()) {
      // The old link stays dead. The text has not gone out, so it can carry a new one.
      const token = newPageToken();
      await t.query("update secondclose.pages set token_hash = $2, token_enc = $3, expires_at = $4, revoked_at = null where evaluation_id = $1",
        [id, hashToken(token), encrypt(token), new Date(now().getTime() + cfg.pageTtlDays * 86400_000).toISOString()]);
    }
    await t.query("update secondclose.pages set status = 'active', updated_at = now() where evaluation_id = $1", [id]);
    await t.query("update secondclose.evaluations set status = 'approved', review_reasons = '[]'::jsonb, updated_at = now() where id = $1", [id]);
    await t.query(
      `update secondclose.messages set status = 'scheduled', status_reason = null, approved_by = $2, approved_at = $3, purchase_confirmed = $4, updated_at = now() where id = $1`,
      [m.id, actor, now().toISOString(), purchase !== "none" && opts.confirmedNotPurchased]);
    await audit(t, actor, "approved", id);
    return yes(m.dry_run || cfg.mode === "DRY_RUN" ? "Approved. This is a dry run, so no text will be sent." : "Approved. The text is scheduled.", { workflow: "message", id: m.id });
  });
}

export async function edit(deps: Deps, id: string, actor: string, input: unknown): Promise<ActionResult> {
  const { db } = deps;
  const ev = await getEvaluation(db, id);
  const analysis = await latestAnalysis(db, id);
  const program = programById(ev?.program_id);
  if (!ev || !analysis || !program || !ev.salesperson_name) return no("There is no page to edit yet.");
  const stop = blocked(ev, analysis);
  if (stop) return no(stop);
  const m = await messageOf(db, id);
  if (m && ["sending", "ambiguous"].includes(m.status)) return no("The text is being sent right now. Try again in a few minutes.");
  const parsed = CopySchema.safeParse(input);
  if (!parsed.success) return no("Some fields are missing.");
  const copy = tidyCopy(parsed.data);
  // People get the same rules as the model: no prices, offers or promises typed in by hand.
  const problems = checkCopy(copy, { program, salespersonName: ev.salesperson_name, internalNotes: internalNotes(analysis) });
  if (problems.length) return no(`Please fix: ${problems.join("; ")}.`);
  await saveContent(deps, ev, copy, { source: "edited", runId: null, actor, autoApprove: false });
  return yes(m?.status === "sent" ? "Saved. The live page is updated." : "Saved. Approve it when it looks right.");
}

/** Write (or rewrite) the page. Staff can fill in a program or salesperson the call left unclear. */
export async function generate(deps: Deps, id: string, actor: string, o: { programId?: string; salespersonId?: string }): Promise<ActionResult> {
  const { db, cfg } = deps;
  const ev = await getEvaluation(db, id);
  const analysis = await latestAnalysis(db, id);
  if (!ev) return no("That evaluation no longer exists.");
  if (!analysis) return no("There is no analysis to write from. Retry processing first.");
  const stop = blocked(ev, analysis);
  if (stop) return no(stop);
  const m = await messageOf(db, id);
  if (m && !UNSENT.includes(m.status)) return no("The text has already gone out. Edit the page instead.");

  const program = programById(o.programId || ev.program_id);
  const person = cfg.salespeople.find((p) => p.id === (o.salespersonId || ev.salesperson_id));
  if (!program) return no("Pick the program that was recommended.");
  if (!person) return no("Pick the salesperson.");
  await db.query("update secondclose.evaluations set program_id = $2, salesperson_id = $3, salesperson_name = $4, updated_at = now() where id = $1",
    [id, program.id, person.id, person.name]);
  const r = await generateFollowUp(deps, id, { actor });
  return r.messageId ? yes("New draft written. Approve it when it looks right.") : no("The draft did not pass the content checks. Try again.");
}

export async function suppress(deps: Deps, id: string, actor: string): Promise<ActionResult> {
  return deps.db.tx(async (t) => {
    await t.query("select id from secondclose.evaluations where id = $1 for update", [id]);
    const changed = await t.query(
      `update secondclose.messages set status = 'suppressed', status_reason = 'suppressed_by_staff', updated_at = now()
       where evaluation_id = $1 and status in (${UNSENT.map((_, i) => `$${i + 2}`).join(",")}) returning id`, [id, ...UNSENT]);
    const m = await messageOf(t, id);
    if (m && !changed.length && m.status !== "suppressed") return no("The text has already gone out. You can still turn the page off.");
    await t.query("update secondclose.pages set status = 'revoked', revoked_at = now(), updated_at = now() where evaluation_id = $1", [id]);
    await t.query("update secondclose.evaluations set status = 'suppressed', updated_at = now() where id = $1", [id]);
    await audit(t, actor, "suppressed", id);
    return yes("Suppressed. Nothing will be sent.");
  });
}

export async function revokePage(deps: Deps, id: string, actor: string): Promise<ActionResult> {
  const [p] = await deps.db.query(
    "update secondclose.pages set status = 'revoked', revoked_at = now(), updated_at = now() where evaluation_id = $1 and status <> 'revoked' returning id", [id]);
  if (!p) return no("There is no live page to turn off.");
  // An approved text must not go out with a dead link.
  await deps.db.query("update secondclose.messages set status = 'held', status_reason = 'page_unavailable', updated_at = now() where evaluation_id = $1 and status = 'scheduled'", [id]);
  await audit(deps.db, actor, "page_revoked", id);
  return yes("Page turned off. The link no longer works.");
}

export async function retry(deps: Deps, id: string, actor: string): Promise<ActionResult> {
  const { db } = deps;
  const ev = await getEvaluation(db, id);
  if (ev?.status !== "failed") return no("Only failed processing can be retried.");
  // The call may have been analyzed already, with only the writing left to do.
  const [flag] = await db.query<{ eligible: boolean }>("select eligible from secondclose.evaluations where id = $1", [id]);
  if (flag.eligible && (await latestAnalysis(db, id))) {
    await audit(db, actor, "retried", id);
    await resolveErrors(db, "evaluation_id", id);
    return generate(deps, id, actor, {});
  }
  const [call] = await db.query<{ id: string }>("select id from secondclose.call_events where evaluation_id = $1 order by segment_index limit 1", [id]);
  return call ? retryCall(deps, call.id, actor, id) : no("The call record is gone, so this can't be retried.");
}

export async function retryCall(deps: Deps, callEventId: string, actor: string, evaluationId: string | null = null): Promise<ActionResult> {
  const { db } = deps;
  const [call] = await db.query<{ id: string }>(
    `update secondclose.call_events set status = 'received', workflow_run_id = null, updated_at = now()
     where id = $1 and status = 'failed' and (transcript_enc is not null or message_id is not null) returning id`, [callEventId]);
  if (!call) return no("This call can't be retried. Its transcript has been cleared.");
  if (evaluationId) {
    await db.query("update secondclose.evaluations set status = 'received', updated_at = now() where id = $1", [evaluationId]);
    await resolveErrors(db, "evaluation_id", evaluationId);
  }
  await resolveErrors(db, "call_event_id", callEventId);
  await audit(db, actor, "retried", evaluationId);
  return yes("Processing again. Refresh in a minute or two.", { workflow: "call", id: call.id });
}

const resolveErrors = (db: Db, column: "evaluation_id" | "call_event_id", id: string) =>
  db.query(`update secondclose.processing_errors set resolved_at = now() where ${column} = $1 and resolved_at is null`, [id]);

export async function setOutbound(deps: Deps, enabled: boolean, actor: string): Promise<ActionResult> {
  await deps.db.query("update secondclose.settings set value = $1::text::jsonb, updated_by = $2, updated_at = now() where key = 'outbound_enabled'", [JSON.stringify(enabled), actor]);
  await audit(deps.db, actor, enabled ? "outbound_on" : "outbound_off", null);
  return yes(enabled ? "Texting is on." : "Texting is off. Nothing will be sent.");
}

/** Someone looked in GoHighLevel and settled a text whose outcome we could not determine. */
export async function settleUnclear(deps: Deps, id: string, actor: string, wasSent: boolean): Promise<ActionResult> {
  const [m] = await deps.db.query(
    `update secondclose.messages set status = $2, status_reason = $3, sent_at = case when $2 = 'sent' then claimed_at else null end, updated_at = now()
     where evaluation_id = $1 and status = 'ambiguous' and claimed_at < $4 returning id`,
    [id, wasSent ? "sent" : "failed", wasSent ? null : "confirmed_not_sent", new Date(deps.now().getTime() - 30 * 60_000).toISOString()]);
  if (!m) return no("Still checking automatically. Try again in half an hour.");
  await audit(deps.db, actor, wasSent ? "marked_sent" : "marked_not_sent", id);
  return yes(wasSent ? "Marked as sent." : "Marked as not sent. You can approve it again.");
}
