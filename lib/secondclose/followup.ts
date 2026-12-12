import { LINK_PLACEHOLDER } from "./ai/schemas";
import { isProduction } from "./config";
import { decrypt } from "./crypto";
import type { Db } from "./db";
import type { Deps } from "./deps";
import type { SendResult } from "./ghl";
import { refreshPurchases } from "./purchase-check";
import { isTimezone, nextAllowed } from "./time";
import type { MessageStatus } from "./types";

// Sending the recap text, at most once.
//
//   scheduled --claim--> sending --accepted--> sent
//                           |------rejected--> failed (or scheduled again on 429)
//                           '------unclear---> ambiguous --found in GoHighLevel--> sent
//                                                  |------not found twice, 5+ min-> scheduled (one more attempt)
//                                                  '------can't tell-------------> stays ambiguous for a person
//
// The claim is one UPDATE that only succeeds from `scheduled`, so concurrent
// workers and workflow retries can't both send.

export type DeliverResult = { done: true; status: MessageStatus; reason?: string } | { done: false; waitUntil: string };

type MessageRow = {
  id: string; evaluation_id: string; status: MessageStatus; body: string; dry_run: boolean; send_at: Date; attempts: number;
  claimed_at: Date | null; reconcile_checks: number; purchase_confirmed: boolean; provider_message_id: string | null; status_reason: string | null;
};
type Context = MessageRow & {
  contact_id: string; salesperson_id: string | null; evaluation_status: string; call_ended_at: Date | null;
  page_status: string | null; page_expires: Date | null; token_enc: string | null;
};

const MAX_ATTEMPTS = 2;
const RECONCILE_AFTER_MS = 2 * 60_000;
const SAFE_TO_RETRY_MS = 5 * 60_000;

async function load(db: Db, id: string): Promise<Context | undefined> {
  return (await db.query<Context>(
    `select m.*, e.contact_id, e.salesperson_id, e.status as evaluation_status, e.call_ended_at,
       p.status as page_status, p.expires_at as page_expires, p.token_enc
     from secondclose.messages m join secondclose.evaluations e on e.id = m.evaluation_id
     left join secondclose.pages p on p.evaluation_id = e.id where m.id = $1`, [id]))[0];
}

async function setStatus(db: Db, id: string, status: MessageStatus, reason: string | null, from: MessageStatus[]): Promise<boolean> {
  const rows = await db.query(
    `update secondclose.messages set status = $2, status_reason = $3, updated_at = now()
     where id = $1 and status in (${from.map((_, i) => `$${i + 4}`).join(",")}) returning id`, [id, status, reason, ...from]);
  if (rows.length) await db.query("insert into secondclose.message_events (message_id, status, detail) values ($1,$2,$3)", [id, status, reason]);
  return rows.length > 0;
}

export async function outboundEnabled(db: Db): Promise<boolean> {
  const [r] = await db.query<{ value: unknown }>("select value from secondclose.settings where key = 'outbound_enabled'");
  return r?.value === true;
}

export const pageUrl = (base: string, token: string) => `${base}/plan/${token}`;

/** One pass: check everything, then send, or say when to come back. */
export async function deliver(deps: Deps, messageId: string): Promise<DeliverResult> {
  const { db, ghl, cfg, now } = deps;
  const m = await load(db, messageId);
  if (!m) return { done: true, status: "suppressed", reason: "deleted" };
  // `sending` here means an earlier attempt died part way, so its outcome is unknown.
  if (m.status === "sending" || m.status === "ambiguous") return reconcile(deps, m);
  if (m.status !== "scheduled") return { done: true, status: m.status, reason: m.status_reason ?? undefined };

  const at = now();
  if (at < new Date(m.send_at)) return { done: false, waitUntil: new Date(m.send_at).toISOString() };

  const stop = async (status: "held" | "suppressed", reason: string): Promise<DeliverResult> => {
    await setStatus(db, m.id, status, reason, ["scheduled"]);
    return { done: true, status, reason };
  };

  // --- Rechecks, all made now and not at approval time ---
  if (m.evaluation_status !== "approved") return stop("held", "evaluation_not_approved");
  if (!m.token_enc || m.page_status !== "active" || !m.page_expires || new Date(m.page_expires) <= at) return stop("held", "page_unavailable");
  const endedAt = m.call_ended_at ? new Date(m.call_ended_at).getTime() : 0;
  if (at.getTime() - endedAt > cfg.maxSendAgeHours * 3600_000) return stop("held", "too_long_after_call");

  const purchase = await refreshPurchases(deps, m.evaluation_id);
  if (purchase === "purchased") {
    await db.query("update secondclose.evaluations set status = 'closed', review_reasons = '[\"already_purchased\"]'::jsonb where id = $1", [m.evaluation_id]);
    return stop("suppressed", "already_purchased");
  }
  if (purchase !== "none" && !m.purchase_confirmed) return stop("held", purchase === "prior_customer" ? "bought_training_before" : "purchase_status_unknown");

  const contact = await ghl.getContact(m.contact_id);
  if (contact.smsBlocked) return stop("suppressed", "sms_opt_out");
  if (!contact.hasPhone) return stop("suppressed", "no_phone_number");
  if (contact.tags.some((t) => cfg.suppressTags.includes(t))) return stop("suppressed", "suppressed_by_tag");

  const [recent] = await db.query(
    `select 1 from secondclose.messages o join secondclose.evaluations e on e.id = o.evaluation_id
     where e.contact_id = $1 and o.id <> $2 and o.status in ('sending','sent','ambiguous') and o.claimed_at > $3`,
    [m.contact_id, m.id, new Date(at.getTime() - cfg.repeatContactDays * 86400_000).toISOString()]);
  if (recent) return stop("held", "recent_follow_up");

  const zones = isTimezone(contact.timezone) ? [contact.timezone] : cfg.fallbackTimezones.filter(isTimezone);
  const slot = nextAllowed(at, zones.length ? zones : [cfg.timezone], cfg.sendStartHour, cfg.sendEndHour);
  if (!slot) return stop("held", "no_allowed_hours");
  if (slot.getTime() - endedAt > cfg.maxSendAgeHours * 3600_000) return stop("held", "too_long_after_call");
  if (slot > at) return { done: false, waitUntil: slot.toISOString() };

  // --- Both switches, and the non-production guard ---
  if (m.dry_run || cfg.mode === "DRY_RUN") {
    await setStatus(db, m.id, "simulated", "dry_run", ["scheduled"]);
    return { done: true, status: "simulated", reason: "dry_run" };
  }
  if (!isProduction() && !cfg.testContactIds.includes(m.contact_id)) return stop("held", "not_a_test_contact");
  if (m.body.split(LINK_PLACEHOLDER).length !== 2) return stop("held", "message_has_no_link");

  const body = m.body.replace(LINK_PLACEHOLDER, pageUrl(cfg.publicBaseUrl, decrypt(m.token_enc)));

  // Claim. Rechecks the switch, the approval and the page inside the same statement.
  const [claimed] = await db.query(
    `update secondclose.messages m set status = 'sending', claim_id = gen_random_uuid(), claimed_at = $2, attempts = attempts + 1, reconcile_checks = 0, updated_at = now()
     where m.id = $1 and m.status = 'scheduled' and m.body = $3
       and exists (select 1 from secondclose.settings s where s.key = 'outbound_enabled' and s.value = 'true'::jsonb)
       and exists (select 1 from secondclose.evaluations e join secondclose.pages p on p.evaluation_id = e.id
                   where e.id = m.evaluation_id and e.status = 'approved' and p.status = 'active')
     returning id`, [m.id, at.toISOString(), m.body]);
  if (!claimed) {
    if (!(await outboundEnabled(db))) return stop("held", "outbound_disabled");
    const again = await load(db, m.id);
    return { done: true, status: again?.status ?? "suppressed", reason: "claimed_elsewhere" };
  }

  const fromNumber = cfg.salespeople.find((p) => p.id === m.salesperson_id)?.fromNumber;
  let r: SendResult;
  try {
    r = await ghl.sendSms({ contactId: m.contact_id, body, fromNumber });
  } catch {
    r = { kind: "ambiguous", reason: "exception" };
  }

  if (r.kind === "accepted") {
    await markSent(db, m.id, r, at);
    return { done: true, status: "sent" };
  }
  if (r.kind === "rejected") {
    if (r.status === 429 && m.attempts + 1 < MAX_ATTEMPTS) {
      await setStatus(db, m.id, "scheduled", "rate_limited", ["sending"]);
      return { done: false, waitUntil: new Date(at.getTime() + 60_000).toISOString() };
    }
    await setStatus(db, m.id, "failed", `rejected_${r.status}`, ["sending"]);
    return { done: true, status: "failed", reason: `rejected_${r.status}` };
  }
  await setStatus(db, m.id, "ambiguous", r.reason, ["sending"]);
  return { done: false, waitUntil: new Date(at.getTime() + RECONCILE_AFTER_MS).toISOString() };
}

async function markSent(db: Db, id: string, r: { messageId: string; conversationId: string | null; status: string | null }, at: Date) {
  await db.query(
    `update secondclose.messages set status = 'sent', status_reason = null, provider_message_id = $2, conversation_id = $3, provider_status = $4,
       sent_at = coalesce(sent_at, $5), updated_at = now() where id = $1 and status in ('sending','ambiguous')`,
    [id, r.messageId, r.conversationId, r.status ?? "pending", at.toISOString()]);
  await db.query("insert into secondclose.message_events (message_id, status, detail) values ($1,'sent',$2)", [id, r.status]);
}

/** An attempt with an unknown outcome. Look for the text in GoHighLevel before anything else. */
async function reconcile(deps: Deps, m: Context): Promise<DeliverResult> {
  const { db, ghl, now } = deps;
  const at = now();
  const claimedAt = new Date(m.claimed_at ?? at);
  const age = at.getTime() - claimedAt.getTime();
  // Another worker may be mid-request, and GoHighLevel needs a moment to list a new message.
  if (age < RECONCILE_AFTER_MS) return { done: false, waitUntil: new Date(claimedAt.getTime() + RECONCILE_AFTER_MS).toISOString() };
  if (m.status === "sending") await setStatus(db, m.id, "ambiguous", "interrupted", ["sending"]);

  let found;
  try {
    // The page token is unique to this message, so it identifies the text exactly.
    found = await ghl.findSms(m.contact_id, new Date(claimedAt.getTime() - 5 * 60_000), `/plan/${decrypt(m.token_enc!)}`);
  } catch {
    if (m.reconcile_checks >= 5) {
      await setStatus(db, m.id, "ambiguous", "could_not_verify", ["ambiguous"]);
      return { done: true, status: "ambiguous", reason: "could_not_verify" };
    }
    await db.query("update secondclose.messages set reconcile_checks = reconcile_checks + 1 where id = $1", [m.id]);
    return { done: false, waitUntil: new Date(at.getTime() + 5 * 60_000).toISOString() };
  }
  if (found) {
    await markSent(db, m.id, found, claimedAt);
    return { done: true, status: "sent", reason: "reconciled" };
  }
  if (m.reconcile_checks < 1 || age < SAFE_TO_RETRY_MS) {
    await db.query("update secondclose.messages set reconcile_checks = reconcile_checks + 1 where id = $1", [m.id]);
    return { done: false, waitUntil: new Date(Math.max(at.getTime() + 60_000, claimedAt.getTime() + SAFE_TO_RETRY_MS)).toISOString() };
  }
  if (m.attempts >= MAX_ATTEMPTS) {
    await setStatus(db, m.id, "failed", "not_found_after_attempts", ["ambiguous"]);
    return { done: true, status: "failed", reason: "not_found_after_attempts" };
  }
  await setStatus(db, m.id, "scheduled", "confirmed_not_sent", ["ambiguous"]);
  return { done: false, waitUntil: at.toISOString() };
}

const FINAL = new Set(["delivered", "failed", "undelivered", "read", "opt_out"]);

/** Copy GoHighLevel's delivery status. Returns true once it is final. */
export async function checkDelivery(deps: Deps, messageId: string): Promise<boolean> {
  const { db, ghl } = deps;
  const [m] = await db.query<MessageRow & { provider_status: string | null }>("select * from secondclose.messages where id = $1", [messageId]);
  if (!m || m.status !== "sent" || !m.provider_message_id) return true;
  const status = await ghl.getDeliveryStatus(m.provider_message_id);
  if (status && status !== m.provider_status) {
    await db.query("update secondclose.messages set provider_status = $2, updated_at = now() where id = $1", [m.id, status]);
    await db.query("insert into secondclose.message_events (message_id, status, detail) values ($1, $2, 'delivery status')", [m.id, status]);
  }
  return Boolean(status && FINAL.has(status));
}

/** The checks kept failing (GoHighLevel down, for example). Never send on a guess. */
export async function holdMessage(deps: Deps, messageId: string, reason: string) {
  await setStatus(deps.db, messageId, "held", reason, ["scheduled"]);
}
