import { z } from "zod";
import type { Config } from "./config";
import { safeEqual, sha256 } from "./crypto";
import { parseDuration, parseTimestamp } from "./time";

// Turns whatever GoHighLevel's webhook action sends into one known shape.
// The recommended mapping (docs/secondclose/README.md) uses the first name in
// each list. The others are tolerated because the exact fields are only
// certain once a real delivery has been inspected.

export const MAX_BODY_BYTES = 2 * 1024 * 1024;

const ALIASES = {
  locationId: ["locationId", "location_id", "location.id"],
  contactId: ["contactId", "contact_id", "contact.id"],
  messageId: ["messageId", "message_id", "callMessageId", "call_message_id", "message.id"],
  duration: ["callDuration", "call_duration", "duration", "durationSeconds"],
  direction: ["callDirection", "call_direction", "direction"],
  startedAt: ["callStartedAt", "call_started_at", "startTime", "start_time", "call_start_time"],
  endedAt: ["callEndedAt", "call_ended_at", "endTime", "end_time", "call_end_time"],
  salespersonId: ["salespersonId", "salesperson_id", "userId", "user_id", "user.id"],
  transcript: ["transcript", "fullTranscript", "full_transcript", "full transcript"],
} as const;

const id = z.string().regex(/^[A-Za-z0-9_-]{5,64}$/);

export type NormalizedCall = {
  callKey: string;
  locationId: string;
  contactId: string;
  messageId: string | null;
  durationSeconds: number | null;
  direction: "inbound" | "outbound" | null;
  startedAt: Date | null;
  endedAt: Date | null;
  endedAtSource: "webhook" | "computed" | null;
  salespersonId: string | null;
  transcript: string | null;
};

export function authorized(headers: Headers, cfg: Config): boolean {
  if (!cfg.webhookSecret) return false; // not configured means closed
  const bearer = (headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  return safeEqual(headers.get("x-secondclose-secret") || bearer, cfg.webhookSecret);
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** JSON or form-encoded. Returns null when the body is neither. */
export function parseBody(raw: string, contentType: string): Obj | null {
  if (contentType.includes("application/x-www-form-urlencoded")) return Object.fromEntries(new URLSearchParams(raw));
  try {
    const j: unknown = JSON.parse(raw);
    return isObj(j) ? j : null;
  } catch {
    return null;
  }
}

function dig(o: Obj, path: string): unknown {
  if (path in o) return o[path];
  return path.split(".").reduce<unknown>((v, k) => (isObj(v) ? v[k] : undefined), o);
}

/** First usable value. Custom fields we mapped win over GoHighLevel's standard ones. */
function pick(body: Obj, names: readonly string[]): unknown {
  for (const src of [body.customData, body.data, body]) {
    if (!isObj(src)) continue;
    for (const n of names) {
      const v = dig(src, n);
      if (v === undefined || v === null) continue;
      if (typeof v === "string" && (!v.trim() || /^\{\{.*\}\}$/.test(v.trim()))) continue; // empty, or a merge field that never resolved
      return v;
    }
  }
  return undefined;
}

const text = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");

export function normalize(body: Obj, cfg: Config): { ok: true; call: NormalizedCall } | { ok: false; reason: string } {
  const g = (k: keyof typeof ALIASES) => pick(body, ALIASES[k]);

  const locationId = text(g("locationId"));
  if (!id.safeParse(locationId).success) return { ok: false, reason: "missing_location_id" };
  if (locationId !== cfg.locationId) return { ok: false, reason: "unexpected_location" };
  const contactId = text(g("contactId"));
  if (!id.safeParse(contactId).success) return { ok: false, reason: "missing_contact_id" };

  const messageId = id.safeParse(text(g("messageId"))).data ?? null;
  const salespersonId = id.safeParse(text(g("salespersonId"))).data ?? null;
  const durationSeconds = parseDuration(g("duration"));
  const dir = text(g("direction")).toLowerCase();
  const direction = dir === "inbound" || dir === "outbound" ? dir : null;

  let startedAt = parseTimestamp(g("startedAt"), cfg.timezone);
  let endedAt = parseTimestamp(g("endedAt"), cfg.timezone);
  let endedAtSource: NormalizedCall["endedAtSource"] = endedAt ? "webhook" : null;
  if (!endedAt && startedAt && durationSeconds !== null) {
    endedAt = new Date(startedAt.getTime() + durationSeconds * 1000);
    endedAtSource = "computed";
  }
  if (!startedAt && endedAt && durationSeconds !== null) startedAt = new Date(endedAt.getTime() - durationSeconds * 1000);

  const t = g("transcript");
  const transcript = typeof t === "string" ? t.replace(/\u0000/g, "").trim() || null : null;

  // Something has to identify this particular call, or redeliveries could not be recognized.
  if (!messageId && !startedAt && !endedAt && !transcript) return { ok: false, reason: "unidentifiable_call" };
  const callKey = messageId
    ? `msg:${messageId}`
    : `hash:${sha256([locationId, contactId, startedAt?.toISOString() ?? "", endedAt?.toISOString() ?? "", startedAt || endedAt ? "" : sha256(transcript ?? "")].join("|"))}`;

  return {
    ok: true,
    call: { callKey, locationId, contactId, messageId, durationSeconds, direction, startedAt, endedAt, endedAtSource, salespersonId, transcript },
  };
}

/** Structure of a payload with every value replaced by its type and length. */
export function describeShape(v: unknown, depth = 0): unknown {
  if (Array.isArray(v)) return depth > 4 ? "array" : { array: v.length, first: v.length ? describeShape(v[0], depth + 1) : null };
  if (isObj(v)) {
    if (depth > 4) return "object";
    // Keys longer than a field name could themselves carry data.
    return Object.fromEntries(Object.entries(v).slice(0, 150).map(([k, x]) => [k.length > 60 ? "(long key)" : k, describeShape(x, depth + 1)]));
  }
  if (typeof v === "string") {
    if (/^\{\{.*\}\}$/.test(v.trim())) return "unresolved merge field";
    const kind = !v.trim() ? "empty" : /^\d+(\.\d+)?$/.test(v) ? "numeric" : /^\d{1,2}:\d{2}(:\d{2})?$/.test(v) ? "clock" : /^\d{4}-\d{2}-\d{2}/.test(v) ? "date-like" : "text";
    return `string(${v.length}, ${kind})`;
  }
  return v === null ? "null" : typeof v;
}
