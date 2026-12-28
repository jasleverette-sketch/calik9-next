import { isLocation, TAGS, TYPES, type LocationId } from "./config";
import { HOUR, type Appointment, type Backend, type Client } from "./backend";
import { pacific } from "./time";

// Public sample clients for showing the page: /my-elite/demo-new, demo-class,
// demo-unlocked and demo-groups. Nothing here talks to GHL. What a visitor changes is kept in
// their own browser cookie for an hour, so visitors never see each other's.

type Store = { client: Client; appointments: Appointment[]; n: number };
const DAY = 24 * HOUR;
const DEMO_URL = "https://zoom.us/";
const STATUSES = ["confirmed", "showed"];

export const isDemo = (token: string) => ["demo-new", "demo-class", "demo-unlocked", "demo-groups"].includes(token);
export const demoCookie = (token: string) => `elite-${token}`;

function save(s: Store): string {
  return JSON.stringify([
    s.n, s.client.location, s.client.tags.includes(TAGS.unlocked) ? 1 : 0,
    s.appointments.filter((a) => a.status !== "cancelled").map((a) => [Number(a.id.slice(4)), a.calendarId, a.start / 60_000, STATUSES.indexOf(a.status)]),
  ]);
}

function restore(text: string | undefined, now: number): Store | null {
  try {
    const [n, location, unlocked, rows] = JSON.parse(text || "") as [number, unknown, number, [number, string, number, number][]];
    if (!Number.isSafeInteger(n) || rows.length > 60) return null;
    return {
      n,
      client: { firstName: "Jordan", tags: unlocked ? [TAGS.access, TAGS.unlocked] : [TAGS.access], location: isLocation(location) ? location : null, enrolledAt: now - 60 * DAY },
      appointments: rows.map(([id, calendarId, minute, status]) => ({
        id: `demo${Number(id)}`, calendarId: String(calendarId), start: Number(minute) * 60_000, end: Number(minute) * 60_000 + HOUR, status: STATUSES[status] || "confirmed", address: DEMO_URL,
      })),
    };
  } catch {
    return null;
  }
}

function open(calendarId: string, day: string, hour: number): boolean {
  const cal = (t: keyof typeof TYPES, l?: LocationId) => {
    const c = TYPES[t].calendars;
    return (Array.isArray(c) ? c : c[l!])[0].id;
  };
  switch (calendarId) {
    case cal("kickstart"): return day === "Sat" && hour === 9;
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
  const add = (type: keyof typeof TYPES, start: number, status = "confirmed") =>
    s.appointments.push({ id: `demo${++s.n}`, calendarId: Object.values(TYPES[type].calendars).flat()[0].id, start, end: start + HOUR, status, address: DEMO_URL });
  if (kind !== "demo-new") {
    s.client.location = "san-jose";
    add("kickstart", hour - 33 * DAY);
    for (const d of [28, 21, 14]) add("beginner", hour - d * DAY, "showed");
    if (kind === "demo-class") add("beginner", now - hour >= 45 * 60_000 ? hour + HOUR : hour); // the Join button is showing
    else add("beginner", hour - 7 * DAY, "showed");
    if (kind === "demo-groups") {
      for (let i = 0; i < 2; i++) add("private", hour - (6 * 24 - i * 3) * HOUR);
      for (let i = 0; i < 6; i++) add("semi", hour - (5 * 24 - i * 12) * HOUR);
    }
  }
  return s;
}

export function demoBackend(token: string, saved?: string): (Backend & { save(): string }) | null {
  if (!isDemo(token)) return null;
  const s = restore(saved, Date.now()) || seed(token);
  const edit = (id: string, change: Partial<Appointment>) => {
    s.appointments = s.appointments.map((a) => (a.id === id ? { ...a, ...change } : a));
  };
  return {
    save: () => save(s),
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
      const a = { id: `demo${++s.n}`, calendarId, start, end: start + HOUR, status: "confirmed", address: DEMO_URL };
      s.appointments = [...s.appointments, a];
      return a;
    },
    move: async (id, calendarId, start) => edit(id, { calendarId, start, end: start + HOUR }),
    setStatus: async (id, status) => edit(id, { status }),
    setLocation: async (location) => { s.client.location = location; },
    addTag: async (tag) => { s.client.tags.push(tag); },
  };
}
