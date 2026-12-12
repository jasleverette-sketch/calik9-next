import { LOCATION_ID } from "@/lib/ghl";

// Every SecondClose setting comes from server-side environment variables.
// Nothing here is NEXT_PUBLIC, so none of it can reach the browser bundle.
// docs/secondclose/README.md lists each variable.

export type Mode = "DRY_RUN" | "APPROVAL_REQUIRED" | "AUTOMATIC";

export type Salesperson = { id: string; name: string; fromNumber?: string };

// "Evaluation Call With Cali K9", the calendar evaluation buyers book on.
const DEFAULT_CALENDARS = "xSOfxXU2ID7QHGuwnKyp";

const str = (name: string) => (process.env[name] || "").trim().replace(/^["']|["']$/g, "").trim();
const list = (name: string, fallback = "") =>
  (str(name) || fallback).split(",").map((s) => s.trim()).filter(Boolean);
function num(name: string, fallback: number, min = 0): number {
  const raw = str(name);
  const n = Number(raw);
  return raw && Number.isFinite(n) && n >= min ? n : fallback;
}

function salespeople(): Salesperson[] {
  try {
    const parsed: unknown = JSON.parse(str("SECONDCLOSE_SALESPEOPLE") || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is Salesperson => typeof p?.id === "string" && typeof p?.name === "string" && !!p.id && !!p.name.trim(),
    );
  } catch {
    return [];
  }
}

function parseMode(): Mode {
  const m = str("SECONDCLOSE_MODE").toUpperCase();
  return m === "AUTOMATIC" || m === "APPROVAL_REQUIRED" ? m : "DRY_RUN"; // anything unexpected is the safe mode
}

export function isProduction(): boolean {
  return process.env.VERCEL_ENV === "production";
}

/** Demo mode: in-memory database with synthetic people. Can never run in production. */
export function isDemo(): boolean {
  if (isProduction()) return false;
  if (str("SECONDCLOSE_DEMO") === "true") return true;
  return process.env.VERCEL_ENV === "preview" && !str("SECONDCLOSE_DATABASE_URL");
}

function publicBaseUrl(): string {
  const set = str("SECONDCLOSE_PUBLIC_BASE_URL");
  if (set) return set.replace(/\/+$/, "");
  if (isProduction()) return "https://calik9.com";
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

export function getConfig() {
  return {
    mode: isDemo() ? ("DRY_RUN" as Mode) : parseMode(),
    locationId: str("SECONDCLOSE_LOCATION_ID") || LOCATION_ID,
    webhookSecret: str("SECONDCLOSE_WEBHOOK_SECRET"),
    inspectPayloads: str("SECONDCLOSE_INSPECT_PAYLOADS") === "true",

    calendarIds: list("SECONDCLOSE_CALENDAR_IDS", DEFAULT_CALENDARS),
    salespeople: salespeople(),
    minDurationSeconds: num("SECONDCLOSE_MIN_DURATION_SECONDS", 600),
    matchBeforeMinutes: num("SECONDCLOSE_MATCH_BEFORE_MINUTES", 60),
    matchAfterMinutes: num("SECONDCLOSE_MATCH_AFTER_MINUTES", 180),
    minConfidence: num("SECONDCLOSE_MIN_CONFIDENCE", 0.8),

    aiProvider: str("SECONDCLOSE_AI_PROVIDER") || "anthropic",
    aiModel: str("SECONDCLOSE_AI_MODEL") || "claude-opus-5-5",

    timezone: str("SECONDCLOSE_TIMEZONE") || "America/Los_Angeles",
    // With no timezone on the contact, the time must be acceptable in all of these.
    fallbackTimezones: list("SECONDCLOSE_FALLBACK_TIMEZONES", "America/Los_Angeles,America/New_York"),
    sendStartHour: num("SECONDCLOSE_SEND_START_HOUR", 9),
    sendEndHour: num("SECONDCLOSE_SEND_END_HOUR", 20),
    sendDelayMinutes: num("SECONDCLOSE_SEND_DELAY_MINUTES", 30),
    maxSendAgeHours: num("SECONDCLOSE_MAX_SEND_AGE_HOURS", 24, 1),
    repeatContactDays: num("SECONDCLOSE_REPEAT_CONTACT_DAYS", 14),
    suppressTags: list("SECONDCLOSE_SUPPRESS_TAGS").map((t) => t.toLowerCase()),
    customerTags: list("SECONDCLOSE_CUSTOMER_TAGS", "academy-package-purchase").map((t) => t.toLowerCase()),
    testContactIds: list("SECONDCLOSE_TEST_CONTACT_IDS"),

    pageTtlDays: num("SECONDCLOSE_PAGE_TTL_DAYS", 30, 1),
    transcriptTtlHours: num("SECONDCLOSE_TRANSCRIPT_TTL_HOURS", 24, 1),
    retentionDays: num("SECONDCLOSE_RETENTION_DAYS", 180, 1),

    publicBaseUrl: publicBaseUrl(),
  };
}

export type Config = ReturnType<typeof getConfig>;

/** Names of settings that are still missing, for the dashboard. Never values. */
export function missingConfig(): string[] {
  if (isDemo()) return [];
  const need = [
    "SECONDCLOSE_DATABASE_URL",
    "SECONDCLOSE_WEBHOOK_SECRET",
    "SECONDCLOSE_ENCRYPTION_KEY",
    "SECONDCLOSE_DASHBOARD_PASSWORD",
    "ANTHROPIC_API_KEY",
    "SECONDCLOSE_GHL_API_TOKEN",
  ].filter((n) => !str(n));
  if (!salespeople().length) need.push("SECONDCLOSE_SALESPEOPLE");
  return need;
}
