import type { Appointment } from "../appointments";
import type { CallMessage, Contact, Ghl, SendResult } from "../ghl";
import type { Transaction } from "../purchases";
import { CASES, DEMO_CALENDAR, DEMO_SALESPERSON } from "./cases";

/** An in-memory GoHighLevel. It has no network code, so nothing it does can reach a person. */
export type FakeGhl = Ghl & {
  contacts: Map<string, Contact>;
  appointments: Map<string, Appointment[]>;
  transactions: Map<string, Transaction[]>;
  callMessages: Map<string, CallMessage>;
  transcripts: Map<string, string>;
  sent: { contactId: string; body: string; messageId: string }[];
  onSend: ((input: { contactId: string; body: string }) => SendResult | "deliver_but_time_out") | null;
  failWith: Partial<Record<keyof Ghl, Error>>;
};

export function fakeGhl(): FakeGhl {
  const f: FakeGhl = {
    contacts: new Map(), appointments: new Map(), transactions: new Map(), callMessages: new Map(), transcripts: new Map(),
    sent: [], onSend: null, failWith: {},
    async getContact(id) {
      boom("getContact");
      return f.contacts.get(id) ?? { firstName: null, lastInitial: null, hasPhone: true, smsBlocked: false, timezone: "America/Los_Angeles", tags: [] };
    },
    async getAppointments(id) { boom("getAppointments"); return f.appointments.get(id) ?? []; },
    async getTransactions(id) { boom("getTransactions"); return f.transactions.get(id) ?? []; },
    async getCallMessage(id) { boom("getCallMessage"); return f.callMessages.get(id) ?? { durationSeconds: null, startedAt: null, userId: null, direction: null }; },
    async getTranscript(id) { boom("getTranscript"); return f.transcripts.get(id) ?? null; },
    async sendSms(input) {
      const result = f.onSend?.(input);
      if (result && result !== "deliver_but_time_out") return result;
      const messageId = `fakeSms${f.sent.length + 1}`;
      f.sent.push({ contactId: input.contactId, body: input.body, messageId });
      return result ? { kind: "ambiguous", reason: "no_response" } : { kind: "accepted", messageId, conversationId: "fakeConversation", status: "pending" };
    },
    async getDeliveryStatus() { boom("getDeliveryStatus"); return "delivered"; },
    async findSms(contactId, _since, needle) {
      boom("findSms");
      const hit = f.sent.find((m) => m.contactId === contactId && m.body.includes(needle));
      return hit ? { messageId: hit.messageId, conversationId: "fakeConversation", status: "delivered" } : null;
    },
  };
  const boom = (k: keyof Ghl) => { const e = f.failWith[k]; if (e) throw e; };
  for (const c of CASES) f.contacts.set(c.contactId, { firstName: c.firstName, lastInitial: c.lastInitial, hasPhone: true, smsBlocked: false, timezone: "America/Los_Angeles", tags: [] });
  return f;
}

const store = globalThis as unknown as { __secondcloseDemoGhl?: FakeGhl };

/** Shared by demo mode. Anyone the seed did not set up has an evaluation booked right now, so a test webhook goes all the way through. */
export function demoGhl(): FakeGhl {
  if (store.__secondcloseDemoGhl) return store.__secondcloseDemoGhl;
  const f = fakeGhl();
  const seeded = f.getAppointments.bind(f);
  f.getAppointments = async (id) => {
    const list = await seeded(id);
    return list.length ? list : [{ id: `demoAppt${id}`, calendarId: DEMO_CALENDAR, status: "confirmed", startTime: new Date(Date.now() - 15 * 60_000), assignedUserId: DEMO_SALESPERSON.id, deleted: false }];
  };
  return (store.__secondcloseDemoGhl = f);
}
