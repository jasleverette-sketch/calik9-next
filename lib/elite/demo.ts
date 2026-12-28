import { TAGS, TYPES, type LocationId } from "./config";
import { HOUR, type Appointment, type Backend, type Client } from "./backend";
import { pacific } from "./time";

// Sample clients for local testing at /my-elite/demo-new, /my-elite/demo-class
// and /my-elite/demo-unlocked. Never talks to GHL. Off in production builds.

type Store = { client: Client; appointments: Appointment[]; n: number };
const g = globalThis as unknown as { __eliteDemo?: Map<string, Store> };
const stores: Map<string, Store> = (g.__eliteDemo ??= new Map());
const DAY = 24 * HOUR;

export const demoEnabled = () => process.env.NODE_ENV !== "production";

function open(calendarId: string, day: string, hour: number): boolean {
  const cal = (t: keyof typeof TYPES, l?: LocationId) => {
    const c = TYPES[t].calendars;
    return (Array.isArray(c) ? c : c[l!])[0].id;
  };
  switch (calendarId) {
    case cal("kickstart"): return day === "Sat" && hour === 9;
    case cal("onboarding"): return (day === "Tue" || day === "Thu") && hour >= 9 && hour < 12;
    case cal("beginner"): return day === "Wed" && hour === 18;
    case cal("intermediate"): return day === "Tue" && hour === 18;
    case cal("group", "san-jose"): return (day === "Sat" || day === "Sun") && (hour === 9 || hour === 11);
    case cal("group", "san-leandro"): return day === "Sun" && (hour === 9 || hour === 11);
    case cal("group", "los-angeles"): return day === "Sat" && (hour === 9 || hour === 10);
    default: return !["Fri", "Sun"].includes(day) && [10, 12, 13, 15, 16].includes(hour);
  }
}

function seed(kind: string): Store {
  const now = Date.now();
  const hour = Math.floor(now / HOUR) * HOUR;
  const s: Store = { client: { firstName: "Jordan", tags: [TAGS.access], location: null, enrolledAt: now - 60 * DAY }, appointments: [], n: 0 };
  const add = (type: "kickstart" | "onboarding" | "beginner", start: number, status = "confirmed") =>
    s.appointments.push({ id: `demo${++s.n}`, calendarId: (TYPES[type].calendars as { id: string }[])[0].id, start, end: start + HOUR, status, address: "https://example.com/zoom" });
  if (kind !== "demo-new") {
    s.client.location = "san-jose";
    add("kickstart", hour - 33 * DAY);
    add("onboarding", hour - 30 * DAY);
    for (const d of [28, 21, 14]) add("beginner", hour - d * DAY, "showed");
    if (kind === "demo-class") add("beginner", hour); // class is on right now
    else add("beginner", hour - 7 * DAY, "showed");
  }
  return s;
}

export function demoBackend(token: string): Backend | null {
  if (!demoEnabled() || !["demo-new", "demo-class", "demo-unlocked"].includes(token)) return null;
  if (!stores.has(token)) stores.set(token, seed(token));
  const s = stores.get(token)!;
  const edit = (id: string, change: Partial<Appointment>) => {
    s.appointments = s.appointments.map((a) => (a.id === id ? { ...a, ...change } : a));
  };
  return {
    client: async () => ({ ...s.client, tags: [...s.client.tags] }),
    appointments: async () => [...s.appointments],
    async freeSlots(calendarId, from, to) {
      const out: number[] = [];
      const first = Math.max(Math.ceil(from / HOUR) * HOUR, Date.now() + 12 * HOUR);
      for (let t = Math.ceil(first / HOUR) * HOUR; t < to; t += HOUR) {
        const p = pacific(t);
        if (open(calendarId, p.weekday, p.hour)) out.push(t);
      }
      return out;
    },
    async book(calendarId, start) {
      const a = { id: `demo${++s.n}`, calendarId, start, end: start + HOUR, status: "confirmed", address: "https://example.com/zoom" };
      s.appointments = [...s.appointments, a];
      return a;
    },
    move: async (id, calendarId, start) => edit(id, { calendarId, start, end: start + HOUR }),
    setStatus: async (id, status) => edit(id, { status }),
    setLocation: async (location) => { s.client.location = location; },
    addTag: async (tag) => { s.client.tags.push(tag); },
  };
}
