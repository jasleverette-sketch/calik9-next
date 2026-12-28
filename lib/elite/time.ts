import { TIMEZONE } from "./config";

const parts = new Intl.DateTimeFormat("en-US", {
  timeZone: TIMEZONE, hourCycle: "h23", weekday: "short",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
});

/** Wall-clock pieces of a moment in Pacific time. */
export function pacific(ms: number) {
  const p = Object.fromEntries(parts.formatToParts(ms).map((x) => [x.type, x.value]));
  return { weekday: p.weekday, date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute), second: Number(p.second) };
}

/** Pacific wall-clock time → epoch ms. */
export function fromPacific(date: string, time = "00:00:00"): number {
  const wanted = Date.parse(`${date}T${time}Z`);
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const p = pacific(guess);
    const shown = Date.parse(`${p.date}T00:00:00Z`) + (p.hour * 3600 + p.minute * 60 + p.second) * 1000;
    guess += wanted - shown;
  }
  return guess;
}

/** GHL returns "2026-07-29 18:00:00" in the location's timezone, and sometimes full ISO. */
export function parseGhlTime(v: string): number {
  const m = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d(?::\d\d)?)(?:\.\d+)?$/.exec(v);
  return m ? fromPacific(m[1], m[2].length === 5 ? `${m[2]}:00` : m[2]) : Date.parse(v);
}
