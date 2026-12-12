// Timezone helpers on top of Intl, so no date library is needed.

const PARTS: Record<string, Intl.DateTimeFormat> = {};

function fmt(tz: string): Intl.DateTimeFormat {
  return (PARTS[tz] ||= new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }));
}

export function isTimezone(tz: string | null | undefined): tz is string {
  if (!tz) return false;
  try {
    fmt(tz);
    return true;
  } catch {
    return false;
  }
}

function wall(at: Date, tz: string) {
  const p = Object.fromEntries(fmt(tz).formatToParts(at).map((x) => [x.type, Number(x.value)]));
  return { y: p.year, mo: p.month, d: p.day, h: p.hour, mi: p.minute, s: p.second };
}

/** Wall-clock time in a timezone to an instant (correct across daylight saving changes). */
export function zonedToDate(y: number, mo: number, d: number, h: number, mi: number, s: number, tz: string): Date {
  const target = Date.UTC(y, mo - 1, d, h, mi, s);
  let guess = target;
  for (let i = 0; i < 3; i++) {
    const w = wall(new Date(guess), tz);
    const diff = target - Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s);
    if (!diff) break;
    guess += diff;
  }
  return new Date(guess);
}

const NAIVE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/;

/**
 * Parse a timestamp from GoHighLevel: ISO with offset, epoch seconds or
 * milliseconds, or "2026-12-14 12:00:00", which GoHighLevel returns in the
 * location's timezone without saying so. Anything else is null, never a guess.
 */
export function parseTimestamp(value: unknown, tz: string): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== "number" && typeof value !== "string") return null;
  const s = String(value).trim();
  if (/^\d{10}$/.test(s)) return new Date(Number(s) * 1000);
  if (/^\d{13}$/.test(s)) return new Date(Number(s));
  const m = s.match(NAIVE);
  if (m) return zonedToDate(+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] || 0), tz);
  if (/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/** Call length in seconds from 1294, "1294", "21:34" or "00:21:34". */
export function parseDuration(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
  if (typeof value !== "string") return null;
  const s = value.trim();
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s));
  const m = s.match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/);
  return m ? Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
}

/** Next moment at or after `at` inside [startHour, endHour) in every timezone, or null if they never overlap. */
export function nextAllowed(at: Date, timezones: string[], startHour: number, endHour: number): Date | null {
  const ok = (d: Date) => timezones.every((tz) => { const { h } = wall(d, tz); return h >= startHour && h < endHour; });
  if (ok(at)) return at;
  const step = 5 * 60_000;
  for (let t = Math.ceil(at.getTime() / step) * step, end = t + 48 * 3600_000; t <= end; t += step) {
    if (ok(new Date(t))) return new Date(t);
  }
  return null;
}
