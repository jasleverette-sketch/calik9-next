import { FIELDS, type LocationId, isLocation } from "./config";
import { parseGhlTime } from "./time";

export type Appointment = {
  id: string;
  calendarId: string;
  start: number;
  end: number;
  status: string;
  address: string;
};

export type Client = {
  firstName: string;
  tags: string[];
  location: LocationId | null;
  /** Bookings before this belong to an earlier program and don't count. */
  enrolledAt: number;
};

/** Everything the portal needs from GHL. demo.ts has an in-memory version. */
export interface Backend {
  client(): Promise<Client | null>;
  appointments(): Promise<Appointment[]>;
  freeSlots(calendarId: string, from: number, to: number): Promise<number[]>;
  book(calendarId: string, start: number, title: string): Promise<Appointment>;
  move(id: string, calendarId: string, start: number): Promise<void>;
  setStatus(id: string, status: "cancelled" | "showed"): Promise<void>;
  setLocation(location: LocationId): Promise<void>;
  addTag(tag: string): Promise<void>;
}

const BASE = "https://services.leadconnectorhq.com";
const LOCATION_ID = "9RVPGbjB6dCgPVsRbKEE";
export const HOUR = 3600_000;

export class GhlError extends Error {
  constructor(public status: number, what: string) {
    super(`GHL ${what} failed (${status})`);
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = (process.env.ELITE_GHL_TOKEN || "").trim();
  if (!token) throw new Error("ELITE_GHL_TOKEN is not set");
  const res = await fetch(BASE + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, Version: "2021-07-28", Accept: "application/json", "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    console.error("elite-portal GHL", method, path.split("?")[0].replace(/[A-Za-z0-9]{18,}/g, ":id"), res.status);
    throw new GhlError(res.status, method);
  }
  return (await res.json().catch(() => ({}))) as T;
}

let fieldIds: Record<string, string> | null = null;
async function fields(create = false): Promise<Record<string, string>> {
  const names = Object.values(FIELDS);
  if (!fieldIds || (create && names.some((n) => !fieldIds![n]))) {
    const r = await call<{ customFields?: { id: string; name: string }[] }>("GET", `/locations/${LOCATION_ID}/customFields?model=contact`);
    fieldIds = Object.fromEntries((r.customFields || []).filter((f) => names.includes(f.name)).map((f) => [f.name, f.id]));
  }
  if (create) {
    for (const name of names.filter((n) => !fieldIds![n])) {
      const r = await call<{ customField: { id: string } }>("POST", `/locations/${LOCATION_ID}/customFields`, { name, dataType: "TEXT", model: "contact" });
      fieldIds[name] = r.customField.id;
    }
  }
  return fieldIds;
}

type RawContact = { firstName?: string; tags?: string[]; dateAdded?: string; customFields?: { id: string; value?: unknown }[] };

async function rawContact(id: string) {
  const [ids, r] = await Promise.all([fields(), call<{ contact: RawContact }>("GET", `/contacts/${id}`)]);
  const value = (name: string) => String(r.contact.customFields?.find((f) => f.id === ids[name])?.value ?? "");
  return { contact: r.contact, value };
}

async function setFields(contactId: string, values: Record<string, string>) {
  const ids = await fields(true);
  await call("PUT", `/contacts/${contactId}`, {
    customFields: Object.entries(values).map(([name, v]) => ({ id: ids[name], field_value: v })),
  });
}

export function ghlBackend(contactId: string): Backend {
  return {
    async client() {
      try {
        const { contact, value } = await rawContact(contactId);
        const loc = value(FIELDS.location);
        return {
          firstName: contact.firstName || "",
          tags: (contact.tags || []).map((t) => t.toLowerCase()),
          location: isLocation(loc) ? loc : null,
          enrolledAt: Date.parse(value(FIELDS.enrolledAt)) || 0,
        };
      } catch (e) {
        if (e instanceof GhlError && (e.status === 404 || e.status === 400)) return null;
        throw e;
      }
    },
    async appointments() {
      type Raw = { id: string; calendarId: string; startTime: string; endTime: string; appointmentStatus?: string; address?: string; deleted?: boolean };
      const r = await call<{ events?: Raw[] }>("GET", `/contacts/${contactId}/appointments`);
      return (r.events || []).filter((e) => !e.deleted).map((e) => ({
        id: e.id, calendarId: e.calendarId,
        start: parseGhlTime(e.startTime), end: parseGhlTime(e.endTime),
        status: (e.appointmentStatus || "confirmed").toLowerCase(), address: e.address || "",
      }));
    },
    async freeSlots(calendarId, from, to) {
      const r = await call<Record<string, { slots?: string[] }>>("GET", `/calendars/${calendarId}/free-slots?startDate=${from}&endDate=${to}`);
      return Object.values(r).flatMap((d) => (d && Array.isArray(d.slots) ? d.slots : [])).map((s) => Date.parse(s));
    },
    async book(calendarId, start, title) {
      // Status is left to the calendar, and automations run, so confirmations go out as usual.
      const r = await call<{ id: string; address?: string; endTime?: string }>("POST", "/calendars/events/appointments", {
        calendarId, locationId: LOCATION_ID, contactId, startTime: new Date(start).toISOString(), title,
      });
      return { id: r.id, calendarId, start, end: r.endTime ? parseGhlTime(r.endTime) : start + HOUR, status: "confirmed", address: r.address || "" };
    },
    async move(id, calendarId, start) {
      await call("PUT", `/calendars/events/appointments/${id}`, { calendarId, startTime: new Date(start).toISOString() });
    },
    async setStatus(id, status) {
      await call("PUT", `/calendars/events/appointments/${id}`, {
        appointmentStatus: status,
        // Checking in must not start automations: two Challenge workflows react to
        // "Showed" on any calendar with a "100 points added!" notification.
        ...(status === "showed" ? { toNotify: false } : {}),
      });
    },
    async setLocation(location) {
      await setFields(contactId, { [FIELDS.location]: location });
    },
    async addTag(tag) {
      await call("POST", `/contacts/${contactId}/tags`, { tags: [tag] });
    },
  };
}

/** Saves the link and start date on the contact. Running it again keeps the original start date. */
export async function saveEnrollment(contactId: string, link: string) {
  await fields(true);
  const { value } = await rawContact(contactId);
  await setFields(contactId, {
    [FIELDS.link]: link,
    ...(value(FIELDS.enrolledAt) ? {} : { [FIELDS.enrolledAt]: new Date().toISOString() }),
  });
}
