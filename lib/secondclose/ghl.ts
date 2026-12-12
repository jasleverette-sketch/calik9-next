import { GHL_BASE } from "@/lib/ghl";
import type { Appointment } from "./appointments";
import type { Config } from "./config";
import type { Transaction } from "./purchases";
import { parseDuration, parseTimestamp } from "./time";
import { joinSentences, type Sentence } from "./transcript";

// Everything SecondClose asks of GoHighLevel goes through this interface, so
// tests and demo mode can swap in a fake that can't reach a real customer.
// Error messages carry the endpoint name and status only, never the response.

export class GhlError extends Error {
  constructor(public endpoint: string, public status: number) {
    super(`GoHighLevel ${endpoint} returned ${status || "no response"}`);
  }
  get retryable() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

export type Contact = {
  firstName: string | null;
  lastInitial: string | null;
  hasPhone: boolean;
  smsBlocked: boolean;
  timezone: string | null;
  tags: string[];
};

export type CallMessage = { durationSeconds: number | null; startedAt: Date | null; userId: string | null; direction: string | null };

export type SendResult =
  | { kind: "accepted"; messageId: string; conversationId: string | null; status: string | null }
  | { kind: "rejected"; status: number } // definitely not sent
  | { kind: "ambiguous"; reason: string }; // might have been sent

export interface Ghl {
  getContact(contactId: string): Promise<Contact>;
  getAppointments(contactId: string): Promise<Appointment[]>;
  getTransactions(contactId: string): Promise<Transaction[]>;
  getCallMessage(messageId: string): Promise<CallMessage>;
  getTranscript(messageId: string): Promise<string | null>;
  sendSms(input: { contactId: string; body: string; fromNumber?: string }): Promise<SendResult>;
  getDeliveryStatus(messageId: string): Promise<string | null>;
  /** An outbound SMS to this contact since `since` whose text contains `needle`. */
  findSms(contactId: string, since: Date, needle: string): Promise<{ messageId: string; conversationId: string | null; status: string | null } | null>;
}

type Any = Record<string, unknown>;
const s = (v: unknown): string => (typeof v === "string" ? v : "");
const orNull = (v: unknown): string | null => s(v).trim() || null;
const obj = (v: unknown): Any => (typeof v === "object" && v !== null ? (v as Any) : {});
const arr = (v: unknown): Any[] => (Array.isArray(v) ? (v as Any[]) : []);

function token(): string {
  const raw = process.env.SECONDCLOSE_GHL_API_TOKEN || process.env.GHL_API_TOKEN || "";
  return raw.trim().replace(/^["']|["']$/g, "").replace(/^Bearer\s+/i, "").trim();
}

const V_CONTACTS = "2021-07-28";
const V_CONVERSATIONS = "2021-04-15";

async function call(endpoint: string, path: string, version: string, init: RequestInit = {}, timeoutMs = 15_000) {
  let res: Response;
  try {
    res = await fetch(`${GHL_BASE}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token()}`, Version: version, Accept: "application/json", "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new GhlError(endpoint, 0);
  }
  if (!res.ok) throw new GhlError(endpoint, res.status);
  return (await res.json()) as unknown;
}

export function realGhl(cfg: Config): Ghl {
  const enc = encodeURIComponent;
  return {
    async getContact(contactId) {
      const c = obj(obj(await call("contact", `/contacts/${enc(contactId)}`, V_CONTACTS)).contact);
      if (!c.id) throw new GhlError("contact", 404);
      const sms = s(obj(obj(c.dndSettings).SMS).status);
      return {
        firstName: orNull(c.firstName),
        lastInitial: orNull(c.lastName)?.charAt(0).toUpperCase() ?? null,
        hasPhone: Boolean(orNull(c.phone)),
        smsBlocked: c.dnd === true || sms === "active" || sms === "permanent",
        timezone: orNull(c.timezone),
        tags: (Array.isArray(c.tags) ? c.tags : []).map((t) => s(t).toLowerCase()),
      };
    },

    async getAppointments(contactId) {
      const r = obj(await call("appointments", `/contacts/${enc(contactId)}/appointments`, V_CONTACTS));
      return arr(r.events).map((e) => ({
        id: s(e.id),
        calendarId: s(e.calendarId),
        status: s(e.appointmentStatus) || s(e.appoinmentStatus), // GoHighLevel returns both spellings
        startTime: parseTimestamp(e.startTime, cfg.timezone),
        assignedUserId: orNull(e.assignedUserId),
        deleted: e.deleted === true,
      }));
    },

    async getTransactions(contactId) {
      const out: Transaction[] = [];
      for (let offset = 0; offset < 1000; offset += 100) {
        const r = obj(await call("transactions",
          `/payments/transactions?altId=${enc(cfg.locationId)}&altType=location&contactId=${enc(contactId)}&limit=100&offset=${offset}`, V_CONTACTS));
        if (!Array.isArray(r.data)) throw new GhlError("transactions", 502);
        const page = arr(r.data);
        for (const t of page) {
          if (t.liveMode === false) continue; // test-mode charges
          const snap = obj(t.chargeSnapshot);
          out.push({
            id: s(t._id),
            contactId: s(t.contactId),
            status: s(t.status).toLowerCase(),
            amount: Number(t.amount) || 0,
            amountRefunded: Number(t.amountRefunded) || 0,
            currency: (s(t.currency) || "USD").toUpperCase(),
            createdAt: s(t.createdAt),
            sourceType: s(t.entitySourceType).toLowerCase(),
            sourceName: s(t.entitySourceName),
            description: s(snap.description) || s(obj(arr(obj(snap.charges).data)[0]).description),
          });
        }
        if (page.length < 100) return out;
      }
      throw new GhlError("transactions", 507); // implausibly many: treat as unreadable
    },

    async getCallMessage(messageId) {
      const r = obj(await call("message", `/conversations/messages/${enc(messageId)}`, V_CONVERSATIONS));
      const m = r.message ? obj(r.message) : r;
      return {
        durationSeconds: parseDuration(obj(m.meta).callDuration ?? obj(obj(m.meta).call).duration),
        startedAt: parseTimestamp(m.dateAdded, cfg.timezone),
        userId: orNull(m.userId),
        direction: orNull(m.direction),
      };
    },

    async getTranscript(messageId) {
      try {
        const r = await call("transcription",
          `/conversations/locations/${enc(cfg.locationId)}/messages/${enc(messageId)}/transcription`, V_CONVERSATIONS);
        const list = Array.isArray(r) ? r : arr(obj(r).transcriptions ?? obj(r).transcription ?? obj(r).data);
        const single = !list.length && s(obj(r).transcript) ? [obj(r)] : list;
        return joinSentences(single as Sentence[]) || null;
      } catch (e) {
        if (e instanceof GhlError && (e.status === 404 || e.status === 400)) return null;
        throw e;
      }
    },

    async sendSms({ contactId, body, fromNumber }) {
      try {
        const r = obj(await call("send", "/conversations/messages", V_CONVERSATIONS, {
          method: "POST",
          body: JSON.stringify({ type: "SMS", contactId, message: body, ...(fromNumber ? { fromNumber } : {}) }),
        }, 30_000));
        const messageId = orNull(r.messageId) || (Array.isArray(r.messageIds) ? orNull(r.messageIds[0]) : null);
        if (!messageId) return { kind: "ambiguous", reason: "no_message_id" };
        return { kind: "accepted", messageId, conversationId: orNull(r.conversationId), status: orNull(r.status) };
      } catch (e) {
        const status = e instanceof GhlError ? e.status : 0;
        // A 4xx was refused before anything went out. Timeouts and 5xx may have gone through.
        if (status >= 400 && status < 500 && status !== 408) return { kind: "rejected", status };
        return { kind: "ambiguous", reason: status ? `http_${status}` : "no_response" };
      }
    },

    async getDeliveryStatus(messageId) {
      const r = obj(await call("message", `/conversations/messages/${enc(messageId)}`, V_CONVERSATIONS));
      return orNull((r.message ? obj(r.message) : r).status);
    },

    async findSms(contactId, since, needle) {
      const q = new URLSearchParams({
        locationId: cfg.locationId, contactId, channel: "SMS", limit: "50", sortBy: "createdAt", sortOrder: "desc", startDate: since.toISOString(),
      });
      const r = obj(await call("message search", `/conversations/messages/export?${q}`, V_CONVERSATIONS));
      if (!Array.isArray(r.messages)) throw new GhlError("message search", 502);
      const hit = arr(r.messages).find((m) => m.contactId === contactId && m.direction === "outbound" && s(m.body).includes(needle));
      return hit ? { messageId: s(hit.id), conversationId: orNull(hit.conversationId), status: orNull(hit.status) } : null;
    },
  };
}
