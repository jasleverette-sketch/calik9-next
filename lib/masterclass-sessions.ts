// Live masterclass schedule. Shared by the date blocks (EventDate), the
// on-site registration form (/free-masterclass-live) and its API route.
//
// As of 2026-12-04 the masterclass runs once a week: Saturday 12 PM Pacific,
// first class Saturday, December 12 (it replaced Wednesday 4 PM Pacific).
// Registration on /free-masterclass is the GHL "Cali K9 Masterclass Live"
// calendar. Add a row to SESSIONS to bring a day back; every date block, FAQ
// answer and session picker follows automatically. To cancel one class, add
// its date to that session's skipDates.

export type SessionId = "monday" | "wednesday" | "saturday";

export type Session = {
  id: SessionId;
  day: string;
  weekday: number; // 0 = Sunday
  hourPacific: number;
  label: string;
  // Los Angeles date (YYYY-MM-DD) of the first class; earlier dates are skipped.
  startsOn?: string;
  // Los Angeles dates (YYYY-MM-DD) with no class; the site shows the next one.
  skipDates?: readonly string[];
};

export const SESSIONS: readonly Session[] = [
  {
    id: "saturday",
    day: "Saturday",
    weekday: 6,
    hourPacific: 12,
    label: "12:00 PM Pacific / 3:00 PM Eastern",
    startsOn: "2026-12-12",
    // No class the day after Christmas or on January 9; after January 2 the
    // next class is Saturday, January 16.
    skipDates: ["2026-12-26", "2027-01-09"],
  },
];

// Sessions /free-masterclass and the GHL-form pages advertise.
export const CLASSIC_SESSIONS: SessionId[] = ["saturday"];
export const ALL_SESSIONS: SessionId[] = SESSIONS.map((s) => s.id);

// The masterclass's name, shown on the masterclass pages, thank-you pages and
// the evaluation pages' promo sections.
export const MASTERCLASS_NAME = "Learn How To Train Your Dog With Jas Leverette";

const TZ = "America/Los_Angeles";

export function sessionById(id: string | null | undefined): Session | undefined {
  return SESSIONS.find((s) => s.id === id);
}

export function sessionsFor(ids: readonly SessionId[]): Session[] {
  return SESSIONS.filter((s) => ids.includes(s.id));
}

// UTC instant of `hourPacific` on a Los Angeles calendar date, correct across
// daylight-saving changes.
function slotInstant(y: number, m: number, d: number, hourPacific: number): Date {
  const guess = new Date(Date.UTC(y, m, d, hourPacific + 7, 0, 0)); // assume PDT (UTC-7)
  try {
    const laHour = Number(
      new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hour12: false }).format(guess),
    );
    return new Date(guess.getTime() - (laHour - hourPacific) * 3600 * 1000);
  } catch {
    return guess;
  }
}

// Today's calendar date in Los Angeles, independent of the runtime's timezone
// (browsers anywhere, Vercel in UTC).
function laToday(now: Date): { y: number; m: number; d: number } {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: TZ,
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }).formatToParts(now);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    return { y: get("year"), m: get("month") - 1, d: get("day") };
  } catch {
    return { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
  }
}

export type Occurrence = {
  session: Session;
  instant: Date;
  dateLabel: string; // "Monday, October 19"
  isoDate: string; // "2026-10-19" (Los Angeles calendar date)
  full: string; // "Monday, October 19 · 4:00 PM Pacific / 7:00 PM Eastern"
};

// The next time this session starts (today's slot counts until it begins),
// never before the session's startsOn date.
export function nextOccurrence(session: Session, now: Date = new Date()): Occurrence {
  let { y, m, d } = laToday(now);
  if (session.startsOn) {
    const [sy, sm, sd] = session.startsOn.split("-").map(Number);
    if (Date.UTC(sy, sm - 1, sd) > Date.UTC(y, m, d)) [y, m, d] = [sy, sm - 1, sd];
  }
  for (let i = 0; i <= 7 * 12; i++) {
    const day = new Date(Date.UTC(y, m, d + i));
    if (day.getUTCDay() !== session.weekday) continue;
    const isoDate = `${day.getUTCFullYear()}-${String(day.getUTCMonth() + 1).padStart(2, "0")}-${String(day.getUTCDate()).padStart(2, "0")}`;
    if (session.skipDates?.includes(isoDate)) continue;
    const instant = slotInstant(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), session.hourPacific);
    if (instant.getTime() < now.getTime()) continue;
    const dateLabel = instant.toLocaleDateString("en-US", { timeZone: TZ, weekday: "long", month: "long", day: "numeric" });
    return { session, instant, dateLabel, isoDate, full: `${dateLabel} · ${session.label}` };
  }
  // Unreachable unless twelve weeks in a row are skipped.
  throw new Error("no occurrence");
}

// "Wednesday" / "Wednesdays"; with several sessions, "Monday or Wednesday" etc.
export function dayPhrase(ids: readonly SessionId[], { plural = false, joiner = "or" } = {}): string {
  const names = sessionsFor(ids).map((s) => (plural ? `${s.day}s` : s.day));
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} ${joiner} ${names[names.length - 1]}`;
}

export function timesAWeek(n: number): string {
  return n === 1 ? "Once A Week" : n === 2 ? "Twice A Week" : n === 3 ? "Three Times A Week" : `${n}x A Week`;
}
