import {
  bookable, CHANGE_NOTICE_HOURS, CLIENTS_CAN_CHANGE, HELP_EMAIL, isLocation, isType, JOIN_OPENS_MINUTES, TAGS, TYPE_IDS, typeOfCalendar, TYPES,
  type LocationId, type SessionType,
} from "./config";
import { HOUR, type Appointment, type Backend, type Client } from "./backend";
import { fromPacific, pacific } from "./time";

export type Booking = {
  id: string;
  type: SessionType;
  start: number;
  end: number;
  label: string;
  /** missed: a Zoom that ended without the Join button being used, so it can be booked again. */
  state: "upcoming" | "done" | "missed";
  canChange: boolean;
};

export type PortalState = {
  firstName: string;
  location: LocationId | null;
  canChangeLocation: boolean;
  /** Private, semi-private and intermediate Zooms are open. */
  unlocked: boolean;
  /** Group classes are open. */
  groupsUnlocked: boolean;
  bookings: Booking[];
  counts: Record<SessionType, { done: number; upcoming: number; left: number; total: number }>;
};

export type Slot = { calendarId: string; start: number; label: string };

/** A problem the client can be told about. */
export class PortalError extends Error {}

const GONE = new Set(["cancelled", "canceled", "invalid"]);

function toBooking(a: Appointment, type: SessionType, now: number): Booking {
  const t = TYPES[type];
  let state: Booking["state"];
  if (a.status === "showed" || a.status === "completed") state = "done";
  // A missed in-person session is used up; a missed Zoom is not.
  else if (a.status === "noshow") state = t.inPerson ? "done" : "missed";
  else if (a.end > now) state = "upcoming";
  else state = t.video && t.inPackage ? "missed" : "done";
  const notice = t.inPerson ? CHANGE_NOTICE_HOURS * HOUR : 0;
  return { id: a.id, type, start: a.start, end: a.end, label: slotLabel(a.calendarId, a.start) || "", state, canChange: CLIENTS_CAN_CHANGE && state === "upcoming" && a.start - now > notice };
}

function calendarRef(calendarId: string) {
  for (const type of TYPE_IDS) {
    const c = TYPES[type].calendars;
    const hit = (Array.isArray(c) ? c : Object.values(c).flat()).find((x) => x.id === calendarId);
    if (hit) return hit;
  }
  return null;
}

/** null means the slot is not offered. */
function slotLabel(calendarId: string, start: number): string | null {
  const ref = calendarRef(calendarId);
  if (!ref) return "";
  const p = pacific(start);
  return ref.slot ? ref.slot(p.weekday, p.hour) : ref.label || "";
}

export function buildState(client: Client, appointments: Appointment[], now: number): PortalState {
  const bookings = appointments
    .filter((a) => !GONE.has(a.status) && a.start >= client.enrolledAt)
    .flatMap((a) => {
      const type = typeOfCalendar(a.calendarId);
      return type ? [toBooking(a, type, now)] : [];
    })
    .sort((a, b) => a.start - b.start);
  const counts = {} as PortalState["counts"];
  for (const type of TYPE_IDS) {
    const total = TYPES[type].total;
    const mine = bookings.filter((b) => b.type === type);
    const done = mine.filter((b) => b.state === "done").length;
    const upcoming = mine.filter((b) => b.state === "upcoming").length;
    counts[type] = { done, upcoming, total, left: Math.max(0, total - done - upcoming) };
  }
  const unlocked = client.tags.includes(TAGS.unlocked) || counts.beginner.done >= TYPES.beginner.total;
  const sessionsDone = (["private", "semi"] as const).every((t) => counts[t].done >= TYPES[t].total);
  return {
    firstName: client.firstName,
    location: client.location,
    canChangeLocation: !bookings.some((b) => TYPES[b.type].inPerson && b.state === "upcoming"),
    unlocked,
    groupsUnlocked: client.tags.includes(TAGS.groupsUnlocked) || (unlocked && sessionsDone),
    bookings,
    counts,
  };
}

async function load(b: Backend, now: number) {
  const [client, appointments] = await Promise.all([b.client(), b.appointments()]);
  if (!client || !client.tags.includes(TAGS.access)) return null;
  return { client, appointments, state: buildState(client, appointments, now) };
}

export async function getState(b: Backend, now = Date.now()): Promise<PortalState | null> {
  return (await load(b, now))?.state ?? null;
}

async function openSlots(b: Backend, type: SessionType, location: LocationId | null, from: number, to: number, busy: Booking[]): Promise<Slot[]> {
  const lists = await Promise.all(
    bookable(type, location).map(async (c) => (await b.freeSlots(c.id, from, to)).map((start) => ({ calendarId: c.id, start }))),
  );
  return lists.flat().flatMap((s) => {
    const label = slotLabel(s.calendarId, s.start);
    if (label === null || s.start < from || s.start >= to) return [];
    if (busy.some((x) => x.start < s.start + HOUR && x.end > s.start)) return [];
    return [{ ...s, label }];
  }).sort((x, y) => x.start - y.start);
}

/** Open times in one Pacific calendar month ("2027-01"). */
export async function monthSlots(b: Backend, type: unknown, month: string, now = Date.now()): Promise<Slot[] | null> {
  if (!isType(type) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new PortalError("Unknown calendar.");
  const loaded = await load(b, now);
  if (!loaded) return null;
  const [y, m] = month.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  const from = Math.max(now, fromPacific(`${month}-01`));
  const to = fromPacific(`${next}-01`);
  if (to <= from || to - now > 200 * 24 * HOUR) return [];
  return openSlots(b, type, loaded.state.location, from, to, loaded.state.bookings.filter((x) => x.state === "upcoming"));
}

async function requireOpen(b: Backend, type: SessionType, location: LocationId | null, want: { calendarId: string; start: number }, busy: Booking[]) {
  const open = await openSlots(b, type, location, want.start, want.start + 1, busy)
    // Some calendars only answer for whole days, so ask again more widely before saying no.
    .then((s) => (s.length ? s : openSlots(b, type, location, want.start - 12 * HOUR, want.start + 12 * HOUR, busy)));
  if (!open.some((s) => s.calendarId === want.calendarId && s.start === want.start)) {
    throw new PortalError("That time was just taken. Please pick another.");
  }
}

export type Action =
  | { action: "book"; type: unknown; slots: unknown }
  | { action: "cancel" | "join"; id: unknown }
  | { action: "move"; id: unknown; slot: unknown }
  | { action: "location"; location: unknown };

export type ActionResult = { state: PortalState; url?: string; error?: string };

function readSlot(v: unknown, now: number) {
  const s = v as { calendarId?: unknown; start?: unknown } | null;
  if (!s || typeof s.calendarId !== "string" || typeof s.start !== "number" || !Number.isSafeInteger(s.start) || s.start <= now) {
    throw new PortalError("Please pick a time.");
  }
  return { calendarId: s.calendarId, start: s.start };
}

export async function act(b: Backend, body: Action, now = Date.now()): Promise<ActionResult | null> {
  const loaded = await load(b, now);
  if (!loaded) return null;
  const { client, state } = loaded;
  let { appointments } = loaded;
  // GHL can take a moment to show a change, so build the reply from what we just did.
  const done = (extra: Partial<ActionResult> = {}): ActionResult => ({ state: buildState(client, appointments, now), ...extra });
  const find = (id: unknown) => {
    const x = state.bookings.find((k) => k.id === id);
    if (!x) throw new PortalError("We couldn't find that session. Refresh the page and try again.");
    return x;
  };
  const changeable = (x: Booking) => {
    if (!CLIENTS_CAN_CHANGE) throw new PortalError(`To cancel or reschedule, email ${HELP_EMAIL}.`);
    if (!x.canChange) throw new PortalError(TYPES[x.type].inPerson
      ? `In-person sessions need ${CHANGE_NOTICE_HOURS} hours notice to change. Please contact the team.`
      : "This session can no longer be changed.");
  };

  switch (body.action) {
    case "location": {
      if (!isLocation(body.location)) throw new PortalError("Please choose a location.");
      if (client.location !== body.location) {
        if (!state.canChangeLocation) throw new PortalError(`You have upcoming in-person sessions. To switch locations, email ${HELP_EMAIL}.`);
        await b.setLocation(body.location);
        client.location = body.location;
      }
      return done();
    }
    case "book": {
      const { type } = body;
      if (!isType(type) || !Array.isArray(body.slots) || !body.slots.length) throw new PortalError("Please pick a time.");
      if (TYPES[type].needs === "zooms" && !state.unlocked) throw new PortalError("This opens after you attend all 4 beginner Zooms.");
      if (TYPES[type].needs === "sessions" && !state.groupsUnlocked) throw new PortalError("Group classes open after you finish your private and semi-private sessions.");
      if (body.slots.length > state.counts[type].left) throw new PortalError("That's more sessions than you have left.");
      const wants = body.slots.map((s) => readSlot(s, now)).sort((x, y) => x.start - y.start);
      if (wants.some((w, i) => i > 0 && w.start - wants[i - 1].start < HOUR)) throw new PortalError("Two of those times overlap.");
      const busy = state.bookings.filter((x) => x.state === "upcoming");
      let booked = 0;
      for (const w of wants) {
        try {
          await requireOpen(b, type, client.location, w, busy);
          appointments = [...appointments, await b.book(w.calendarId, w.start, `${TYPES[type].name} - Elite`)];
          booked++;
        } catch (e) {
          if (!booked) throw e;
          console.error("elite-portal partial booking", e instanceof Error ? e.message : e);
          return done({ error: `We booked ${booked} of ${wants.length}. The rest didn't go through, so please pick again.` });
        }
      }
      return done();
    }
    case "cancel": {
      const x = find(body.id);
      changeable(x);
      await b.setStatus(x.id, "cancelled");
      appointments = appointments.map((a) => (a.id === x.id ? { ...a, status: "cancelled" } : a));
      return done();
    }
    case "move": {
      const x = find(body.id);
      changeable(x);
      const w = readSlot(body.slot, now);
      await requireOpen(b, x.type, client.location, w, state.bookings.filter((k) => k.state === "upcoming" && k.id !== x.id));
      await b.move(x.id, w.calendarId, w.start);
      appointments = appointments.map((a) => (a.id === x.id ? { ...a, ...w, end: w.start + (a.end - a.start) } : a));
      return done();
    }
    case "join": {
      const x = find(body.id);
      if (!TYPES[x.type].video) throw new PortalError("This session isn't on Zoom.");
      if (now < x.start - JOIN_OPENS_MINUTES * 60_000) throw new PortalError(`The Join button opens ${JOIN_OPENS_MINUTES} minutes before class.`);
      if (now > x.end) throw new PortalError("This class has ended.");
      const raw = appointments.find((a) => a.id === x.id)!;
      const url = /https:\/\/[^\s"'<>]+/.exec(raw.address)?.[0];
      if (raw.status !== "showed") {
        try {
          await b.setStatus(x.id, "showed");
          appointments = appointments.map((a) => (a.id === x.id ? { ...a, status: "showed" } : a));
          const after = buildState(client, appointments, now);
          if (after.unlocked && !client.tags.includes(TAGS.unlocked)) await b.addTag(TAGS.unlocked);
        } catch (e) {
          // Never keep someone out of class because attendance didn't save.
          console.error("elite-portal attendance not saved", e instanceof Error ? e.message : e);
        }
      }
      if (!url) return done({ error: "You're checked in, but the Zoom link is missing here. Use the link in your class email." });
      return done({ url });
    }
    default:
      throw new PortalError("Unknown request.");
  }
}
