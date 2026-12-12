import { ANALYSIS_PROMPT_VERSION, ANALYSIS_SYSTEM, analysisUser, COPY_PROMPT_VERSION, COPY_SYSTEM, copyUser, type CopyInput } from "./ai/prompts";
import { AiError } from "./ai/provider";
import { checkCopy, looksLikeInjection, tidyCopy, verifyAnalysis } from "./ai/guards";
import { ANALYSIS_SCHEMA_VERSION, AnalysisSchema, COPY_SCHEMA_VERSION, CopySchema, type Analysis, type Copy } from "./ai/schemas";
import { matchAppointment } from "./appointments";
import { decrypt, encrypt, hashToken, newPageToken } from "./crypto";
import type { Db } from "./db";
import type { Deps } from "./deps";
import { decide } from "./eligibility";
import { audit, describeError } from "./errors";
import { programById } from "./knowledge";
import { refreshPurchases } from "./purchase-check";
import { transcriptQuality } from "./transcript";
import type { EvaluationStatus } from "./types";

export type CallRow = {
  id: string; evaluation_id: string | null; location_id: string; contact_id: string; message_id: string | null;
  duration_seconds: number | null; started_at: Date | null; ended_at: Date | null; ended_at_source: string | null;
  salesperson_id: string | null; transcript_enc: string | null; status: string; segment_index: number; created_at: Date;
};
export type EvaluationRow = {
  id: string; contact_id: string; appointment_id: string | null; salesperson_id: string | null; salesperson_name: string | null;
  customer_first_name: string | null; dog_name: string | null; mode: string; status: EvaluationStatus; program_id: string | null;
  call_ended_at: Date | null; review_reasons: string[]; purchase_status: string; classification: string | null;
};

export const getEvaluation = async (db: Db, id: string) =>
  (await db.query<EvaluationRow>("select * from secondclose.evaluations where id = $1", [id]))[0];
const getCall = async (db: Db, id: string) =>
  (await db.query<CallRow>("select * from secondclose.call_events where id = $1", [id]))[0];

async function setCall(db: Db, id: string, status: string, reason: string | null, dropTranscript: boolean) {
  await db.query(
    `update secondclose.call_events set status = $2, status_reason = $3, updated_at = now(),
       transcript_enc = case when $4::boolean then null else transcript_enc end where id = $1`, [id, status, reason, dropTranscript]);
}

export async function setReview(db: Db, evaluationId: string, reasons: string[]) {
  await db.query(
    `update secondclose.evaluations set status = 'needs_review', eligible = false, review_reasons = $2::text::jsonb, updated_at = now() where id = $1`,
    [evaluationId, JSON.stringify([...new Set(reasons)])]);
}

/**
 * Step 1. Claim the call, fill in missing details, find the evaluation
 * appointment, and attach the call to one evaluation.
 */
export async function matchCall(deps: Deps, callEventId: string, runId: string): Promise<{ evaluationId: string } | { done: string }> {
  const { db, ghl, cfg, now } = deps;
  // One workflow run holds a call at a time. The same run may claim it again, so a
  // step retried after a crash carries on. Another run may take over after ten minutes.
  const [claimed] = await db.query(
    `update secondclose.call_events set status = 'processing', claimed_at = $2, updated_at = $2, workflow_run_id = $4
     where id = $1 and (status in ('received','failed') or (status = 'processing' and (workflow_run_id = $4 or claimed_at < $3))) returning id`,
    [callEventId, now().toISOString(), new Date(now().getTime() - 10 * 60_000).toISOString(), runId]);
  if (!claimed) return { done: "already_handled" };
  try {
    return await match();
  } catch (e) {
    // Let a retry claim it again straight away.
    await db.query("update secondclose.call_events set status = 'received' where id = $1 and status = 'processing'", [callEventId]);
    throw e;
  }

  async function match(): Promise<{ evaluationId: string } | { done: string }> {
    let call = await getCall(db, callEventId);

    if (call.message_id && (call.duration_seconds === null || !call.ended_at || !call.salesperson_id)) {
      try {
        const m = await ghl.getCallMessage(call.message_id);
        const duration = call.duration_seconds ?? m.durationSeconds;
        const started = call.started_at ?? m.startedAt;
        const ended = call.ended_at ?? (started && duration !== null ? new Date(new Date(started).getTime() + duration * 1000) : null);
        await db.query(
          `update secondclose.call_events set duration_seconds = $2, started_at = $3, ended_at = $4, salesperson_id = $5,
             ended_at_source = coalesce(ended_at_source, $6) where id = $1`,
          [call.id, duration, started ? new Date(started).toISOString() : null, ended ? new Date(ended).toISOString() : null,
            call.salesperson_id ?? m.userId, ended ? "message" : null]);
      } catch (e) {
        if (describeError(e).retryable) throw e; // a permanent refusal (missing scope) just leaves the details unknown
      }
      call = await getCall(db, callEventId);
    }
    if (!call.ended_at) {
      // The transcript arrives after the call, so the arrival time is never too early.
      await db.query("update secondclose.call_events set ended_at = created_at, ended_at_source = 'estimated' where id = $1", [call.id]);
      call = await getCall(db, callEventId);
    }

    const callStart = new Date(call.started_at ?? new Date(new Date(call.ended_at!).getTime() - (call.duration_seconds ?? 0) * 1000));
    const matched = matchAppointment(await ghl.getAppointments(call.contact_id), callStart, cfg);

    if (matched.kind !== "matched") {
      const short = call.duration_seconds !== null && call.duration_seconds < cfg.minDurationSeconds;
      if (matched.kind === "none" && short) {
        // Every recorded call at the company arrives here. Short ones unrelated to an evaluation are not kept.
        await setCall(db, call.id, "ignored", "no_matching_appointment", true);
        return { done: "ignored" };
      }
      const evaluationId = (await attach(`call:${call.id}`, null)).id;
      await setReview(db, evaluationId, [matched.kind === "none" ? "no_matching_appointment" : "ambiguous_appointment"]);
      await setCall(db, call.id, "processed", matched.kind, true);
      return { done: "needs_review" };
    }

    const a = matched.appointment;
    const ev = await attach(`appt:${a.id}`, a);
    if (ev.segment > 1) {
      await holdForExtraCall(db, ev.id);
      await setCall(db, call.id, "processed", "additional_segment", true);
      return { done: "additional_segment" };
    }
    return { evaluationId: ev.id };

    async function attach(dedupeKey: string, appt: { id: string; calendarId: string; startTime: Date | null; assignedUserId: string | null } | null) {
      // Who actually spoke wins over who the calendar assigned.
      const person = cfg.salespeople.find((p) => p.id === call.salesperson_id) ??
        (call.salesperson_id ? undefined : cfg.salespeople.find((p) => p.id === appt?.assignedUserId));
      return db.tx(async (t) => {
        await t.query(
          `insert into secondclose.evaluations
             (location_id, contact_id, dedupe_key, appointment_id, calendar_id, appointment_start, salesperson_id, salesperson_name, mode, call_ended_at)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict (location_id, dedupe_key) do nothing`,
          [call.location_id, call.contact_id, dedupeKey, appt?.id ?? null, appt?.calendarId ?? null, appt?.startTime?.toISOString() ?? null,
            person?.id ?? call.salesperson_id ?? appt?.assignedUserId ?? null, person?.name ?? null, cfg.mode, new Date(call.ended_at!).toISOString()]);
        // Row lock, so two calls for one appointment are numbered one after the other.
        const [ev] = await t.query<{ id: string }>(
          "select id from secondclose.evaluations where location_id = $1 and dedupe_key = $2 for update", [call.location_id, dedupeKey]);
        const [{ n }] = await t.query<{ n: number }>(
          "select count(*)::int as n from secondclose.call_events where evaluation_id = $1 and id <> $2", [ev.id, call.id]);
        const segment = call.evaluation_id === ev.id ? call.segment_index : n + 1;
        await t.query("update secondclose.call_events set evaluation_id = $2, segment_index = $3 where id = $1", [call.id, ev.id, segment]);
        return { id: ev.id, segment };
      });
    }
  }
}

/** A second call can change the outcome, so anything unsent waits for a person. */
async function holdForExtraCall(db: Db, evaluationId: string) {
  const reason = JSON.stringify(["multiple_calls_for_appointment"]);
  await db.query(
    `update secondclose.messages set status = 'held', status_reason = 'multiple_calls_for_appointment', updated_at = now()
     where evaluation_id = $1 and status in ('draft','scheduled')`, [evaluationId]);
  const [sent] = await db.query("select 1 from secondclose.messages where evaluation_id = $1 and status in ('sending','sent','ambiguous')", [evaluationId]);
  await db.query(
    `update secondclose.evaluations set updated_at = now(),
       review_reasons = case when review_reasons @> $2::text::jsonb then review_reasons else review_reasons || $2::text::jsonb end,
       status = case when not $3::boolean and status in ('received','processing','pending_approval','approved','needs_review') then 'needs_review' else status end
     where id = $1`, [evaluationId, reason, Boolean(sent)]);
}

async function nextVersion(db: Db, table: "analyses" | "generated_content", evaluationId: string): Promise<number> {
  const [r] = await db.query<{ v: number }>(`select coalesce(max(version), 0)::int + 1 as v from secondclose.${table} where evaluation_id = $1`, [evaluationId]);
  return r.v;
}

async function logRun(deps: Deps, r: {
  evaluationId: string; operation: "analysis" | "copy"; status: string; error?: string; model?: string; input?: number | null; output?: number | null; startedAt: number;
}): Promise<string> {
  const [row] = await deps.db.query<{ id: string }>(
    `insert into secondclose.ai_runs (evaluation_id, operation, provider, model, prompt_version, schema_version, status, error_code, input_tokens, output_tokens, latency_ms)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
    [r.evaluationId, r.operation, deps.ai.name, r.model ?? deps.ai.model,
      r.operation === "analysis" ? ANALYSIS_PROMPT_VERSION : COPY_PROMPT_VERSION,
      r.operation === "analysis" ? ANALYSIS_SCHEMA_VERSION : COPY_SCHEMA_VERSION,
      r.status, r.error ?? null, r.input ?? null, r.output ?? null, Date.now() - r.startedAt]);
  return row.id;
}

export async function latestAnalysis(db: Db, evaluationId: string): Promise<Analysis | null> {
  const [r] = await db.query<{ data: Analysis }>("select data from secondclose.analyses where evaluation_id = $1 order by version desc limit 1", [evaluationId]);
  return r?.data ?? null;
}

/** Step 2. Get the transcript, analyze it, check purchases, and decide. */
export async function analyzeCall(deps: Deps, callEventId: string, evaluationId: string): Promise<{ eligible: boolean }> {
  const { db, ghl, ai, cfg } = deps;
  const call = await getCall(db, callEventId);
  await db.query("update secondclose.evaluations set status = 'processing', updated_at = now() where id = $1 and status in ('received','failed','processing')", [evaluationId]);

  let transcript = call.transcript_enc ? decrypt(call.transcript_enc) : null;
  let quality = transcriptQuality(transcript, call.duration_seconds);
  if (quality !== "ok" && call.message_id) {
    try {
      const fetched = await ghl.getTranscript(call.message_id);
      if (fetched && fetched.length > (transcript?.length ?? 0)) {
        transcript = fetched;
        quality = transcriptQuality(transcript, call.duration_seconds);
        await db.query(
          "update secondclose.call_events set transcript_enc = $2, transcript_source = 'api', transcript_expires_at = $3 where id = $1",
          [call.id, encrypt(transcript), new Date(deps.now().getTime() + cfg.transcriptTtlHours * 3600_000).toISOString()]);
      }
    } catch (e) {
      if (describeError(e).retryable) throw e;
    }
  }
  if (!transcript || quality === "missing") {
    await setReview(db, evaluationId, ["missing_transcript"]);
    await setCall(db, call.id, "processed", "missing_transcript", true);
    return { eligible: false };
  }

  const startedAt = Date.now();
  let result;
  try {
    result = await ai.generate({ operation: "analysis", system: ANALYSIS_SYSTEM, user: analysisUser(transcript, call.duration_seconds), schema: AnalysisSchema, maxTokens: 16_000 });
  } catch (e) {
    await logRun(deps, { evaluationId, operation: "analysis", status: "failed", error: e instanceof AiError ? e.code : "unexpected", startedAt });
    throw e;
  }
  const runId = await logRun(deps, { evaluationId, operation: "analysis", status: "succeeded", model: result.model, input: result.inputTokens, output: result.outputTokens, startedAt });
  const { analysis, reasons } = verifyAnalysis(result.data, transcript);
  if (quality === "partial") reasons.push("partial_transcript");
  if (looksLikeInjection(transcript)) reasons.push("possible_prompt_injection");

  // The CRM's spelling of the customer's name beats speech-to-text.
  const contact = await ghl.getContact(call.contact_id);
  const dogName = analysis.dogs.map((d) => d.name).filter(Boolean).join(" and ") || null;
  const program = programById(analysis.recommendation?.programId);

  await db.query("insert into secondclose.analyses (evaluation_id, ai_run_id, version, data) values ($1,$2,$3,$4::text::jsonb)",
    [evaluationId, runId, await nextVersion(db, "analyses", evaluationId), JSON.stringify(analysis)]);
  await db.query(
    `update secondclose.evaluations set classification = $2, confidence = $3, dog_name = $4, program_id = $5,
       customer_first_name = $6, customer_last_initial = $7, updated_at = now() where id = $1`,
    [evaluationId, analysis.classification, analysis.confidence, dogName, program?.id ?? null,
      contact.firstName ?? analysis.customerFirstName, contact.lastInitial]);

  const purchase = await refreshPurchases(deps, evaluationId);
  const ev = await getEvaluation(db, evaluationId);
  // A second call may have arrived while the model was working.
  const [extra] = await db.query("select 1 from secondclose.call_events where evaluation_id = $1 and segment_index > 1", [evaluationId]);
  if (extra) reasons.push("multiple_calls_for_appointment");
  const d = decide({ analysis, purchase, durationSeconds: call.duration_seconds, salespersonKnown: Boolean(ev.salesperson_name), extraReasons: reasons, cfg });

  if (d.outcome === "eligible") {
    await db.query("update secondclose.evaluations set eligible = true, review_reasons = '[]'::jsonb, updated_at = now() where id = $1", [evaluationId]);
  } else if (d.outcome === "review") {
    await setReview(db, evaluationId, d.reasons);
  } else {
    await db.query("update secondclose.evaluations set status = 'closed', eligible = false, review_reasons = $2::text::jsonb, updated_at = now() where id = $1",
      [evaluationId, JSON.stringify(d.reasons)]);
  }
  // The analysis is stored, so the transcript is no longer needed here. GoHighLevel keeps the original.
  await setCall(db, call.id, "processed", null, true);
  return { eligible: d.outcome === "eligible" };
}

/** Step 3. Write the page and the text, then either wait for approval or schedule. */
export async function generateFollowUp(deps: Deps, evaluationId: string, opts: { actor?: string } = {}): Promise<{ messageId: string | null; autoSend: boolean }> {
  const { db, ai, cfg } = deps;
  const ev = await getEvaluation(db, evaluationId);
  const analysis = await latestAnalysis(db, evaluationId);
  const program = programById(ev?.program_id);
  if (!ev || !analysis || !program || !ev.salesperson_name) {
    await setReview(db, evaluationId, [!program ? "no_clear_recommendation" : "salesperson_unknown"]);
    return { messageId: null, autoSend: false };
  }

  const input: CopyInput = {
    customerFirstName: ev.customer_first_name, dogs: analysis.dogs, challenges: analysis.trainingChallenges,
    goals: analysis.desiredOutcomes, motivations: analysis.motivations, questions: analysis.questions,
    agreedNextSteps: analysis.agreedNextSteps, salespersonName: ev.salesperson_name, program,
  };
  const ctx = { program, salespersonName: ev.salesperson_name, internalNotes: internalNotes(analysis) };

  let copy: Copy | null = null;
  let runId: string | null = null;
  let problems: string[] = [];
  for (let attempt = 0; attempt < 2 && !copy; attempt++) {
    const startedAt = Date.now();
    let r;
    try {
      r = await ai.generate({ operation: "copy", system: COPY_SYSTEM, user: copyUser(input, problems), schema: CopySchema, maxTokens: 8_000 });
    } catch (e) {
      await logRun(deps, { evaluationId, operation: "copy", status: "failed", error: e instanceof AiError ? e.code : "unexpected", startedAt });
      throw e;
    }
    const draft = tidyCopy(r.data);
    problems = checkCopy(draft, ctx);
    runId = await logRun(deps, { evaluationId, operation: "copy", status: problems.length ? "rejected" : "succeeded", model: r.model, input: r.inputTokens, output: r.outputTokens, startedAt });
    if (!problems.length) copy = draft;
  }
  if (!copy) {
    await setReview(db, evaluationId, ["copy_failed_checks"]);
    return { messageId: null, autoSend: false };
  }
  return saveContent(deps, ev, copy, { source: "ai", runId, actor: opts.actor ?? null, autoApprove: !opts.actor && cfg.mode === "AUTOMATIC" && ev.mode === "AUTOMATIC" });
}

export function internalNotes(a: Analysis): string[] {
  return [...a.internalObjections, ...a.manualReviewReasons, ...a.conflictingSignals, a.classificationReason];
}

/** Store a new content version and point the page and the unsent text at it. */
export async function saveContent(
  deps: Deps, ev: EvaluationRow, copy: Copy,
  o: { source: "ai" | "edited"; runId: string | null; actor: string | null; autoApprove: boolean },
): Promise<{ messageId: string; autoSend: boolean }> {
  const { db, cfg, now } = deps;
  const sendAt = new Date(new Date(ev.call_ended_at ?? now()).getTime() + cfg.sendDelayMinutes * 60_000);
  const expires = new Date(now().getTime() + cfg.pageTtlDays * 86400_000);
  return db.tx(async (t) => {
    await t.query("select id from secondclose.evaluations where id = $1 for update", [ev.id]);
    // Another call for this appointment may have landed while the page was being written.
    const [extra] = o.actor ? [] : await t.query("select 1 from secondclose.call_events where evaluation_id = $1 and segment_index > 1", [ev.id]);
    const approve = o.autoApprove && !extra;
    const [content] = await t.query<{ id: string }>(
      "insert into secondclose.generated_content (evaluation_id, ai_run_id, version, source, data, created_by) values ($1,$2,$3,$4,$5::text::jsonb,$6) returning id",
      [ev.id, o.runId, await nextVersion(t, "generated_content", ev.id), o.source, JSON.stringify(copy), o.actor]);

    const token = newPageToken();
    // An existing page keeps its token. The generated one is only used on first insert.
    await t.query(
      `insert into secondclose.pages (evaluation_id, content_id, token_hash, token_enc, expires_at, status) values ($1,$2,$3,$4,$5,$6)
       on conflict (evaluation_id) do update set content_id = excluded.content_id, updated_at = now(),
         status = case when pages.status = 'revoked' then 'revoked' else excluded.status end`,
      [ev.id, content.id, hashToken(token), encrypt(token), expires.toISOString(), approve ? "active" : "draft"]);

    // A text that already went out is history. Only an unsent one takes the new wording.
    const [m] = await t.query<{ id: string }>(
      `insert into secondclose.messages (evaluation_id, status, body, dry_run, send_at, approved_by, approved_at) values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (evaluation_id, kind) do update set body = excluded.body, status = excluded.status, status_reason = null,
         approved_by = excluded.approved_by, approved_at = excluded.approved_at, updated_at = now()
       where messages.status in ('draft','scheduled','held','failed','simulated') returning id`,
      [ev.id, approve ? "scheduled" : extra ? "held" : "draft", copy.sms, ev.mode === "DRY_RUN", sendAt.toISOString(),
        approve ? "automatic" : null, approve ? now().toISOString() : null]);
    if (m && extra) {
      await setReview(t, ev.id, ["multiple_calls_for_appointment"]);
    } else if (m) {
      await t.query("update secondclose.evaluations set status = $2, eligible = true, review_reasons = '[]'::jsonb, updated_at = now() where id = $1",
        [ev.id, approve ? "approved" : "pending_approval"]);
    } else {
      // The customer already has the link, so the edited page stays live.
      await t.query("update secondclose.pages set status = 'active' where evaluation_id = $1 and status = 'draft'", [ev.id]);
    }
    if (o.actor) await audit(t, o.actor, o.source === "edited" ? "edited" : "regenerated", ev.id);
    const [msg] = await t.query<{ id: string }>("select id from secondclose.messages where evaluation_id = $1", [ev.id]);
    return { messageId: msg.id, autoSend: approve && Boolean(m) };
  });
}

/** Called when a step gives up. */
export async function markFailed(deps: Deps, callEventId: string, evaluationId: string | null) {
  await deps.db.query("update secondclose.call_events set status = 'failed', updated_at = now() where id = $1 and status in ('received','processing')", [callEventId]);
  if (evaluationId) await deps.db.query("update secondclose.evaluations set status = 'failed', updated_at = now() where id = $1 and status in ('received','processing')", [evaluationId]);
}
