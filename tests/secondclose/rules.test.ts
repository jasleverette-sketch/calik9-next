import { describe, expect, test } from "vitest";
import { checkCopy, looksLikeInjection, tidyCopy } from "@/lib/secondclose/ai/guards";
import { copyUser } from "@/lib/secondclose/ai/prompts";
import type { Copy } from "@/lib/secondclose/ai/schemas";
import { matchAppointment } from "@/lib/secondclose/appointments";
import { createSession, readSession } from "@/lib/secondclose/auth";
import { getConfig, isDemo } from "@/lib/secondclose/config";
import { decrypt, encrypt, newPageToken } from "@/lib/secondclose/crypto";
import { caseByKey } from "@/lib/secondclose/demo/cases";
import { demoProvider } from "@/lib/secondclose/demo/ai";
import { CopySchema } from "@/lib/secondclose/ai/schemas";
import { FAQS, MEDIA, programById, PROGRAMS, relevantMedia } from "@/lib/secondclose/knowledge";
import { evaluatePurchases, type Transaction } from "@/lib/secondclose/purchases";
import { nextAllowed, parseDuration, parseTimestamp } from "@/lib/secondclose/time";
import { isPrivatePath } from "@/lib/lander-routes";

const elite = programById("elite_in_person_24")!;
const details = { customerFirstName: "Morgan", dogs: [{ name: "Biscuit", breed: null, age: null }], challenges: [], goals: ["Calm walks"], motivations: [], questions: [], agreedNextSteps: [], salespersonName: "Alex", program: elite };
const goodCopy = async (): Promise<Copy> =>
  (await demoProvider().generate({ operation: "copy", system: "", user: copyUser(details), schema: CopySchema, maxTokens: 1 })).data;
const ctx = { program: elite, salespersonName: "Alex", internalNotes: ["I think the price is a stretch right now"] };

describe("copy checks", () => {
  test("good copy passes", async () => expect(checkCopy(await goodCopy(), ctx)).toEqual([]));
  test.each([
    ["a price", { introduction: "It is only $2,497." }], ["a percentage", { introduction: "Save 20% now." }],
    ["a guarantee", { whyRecommended: "We guarantee a calm dog." }], ["a refund promise", { whyRecommended: "Money-back if it fails." }],
    ["a discount", { introduction: "There is a discount for you." }], ["pressure", { introduction: "This is your last chance." }],
    ["a link", { introduction: "See www.example.com for more." }], ["a phone number", { nextSteps: ["Call 408-555-1234"] }],
    ["the recording", { introduction: "I went through the transcript of our call." }], ["hesitation", { introduction: "I know you were on the fence." }],
    ["internal notes", { introduction: "You said I think the price is a stretch right now, and that is fine." }],
    ["markup", { headline: "<b>Calm walks</b>" }], ["an unfilled blank", { headline: "Calm walks for [dog name]" }],
    ["no link in the text", { sms: "Hey Morgan, Alex here with Cali K9!" }], ["two links in the text", { sms: "Alex at Cali K9 {{personalized_link}} {{personalized_link}}" }],
    ["a nameless text", { sms: "Your recap is ready at Cali K9 {{personalized_link}}" }],
    ["an unapproved FAQ", { faqs: [{ faqId: "made_up", question: "Is it free?" }] }], ["an empty page", { goals: [] }],
  ] as [string, Partial<Copy>][])("rejects %s", async (_, change) => {
    expect(checkCopy({ ...(await goodCopy()), ...change }, ctx)).not.toEqual([]);
  });
  test("em dashes are cleaned up", async () => expect(tidyCopy({ ...(await goodCopy()), headline: "Biscuit — calm walks" }).headline).toBe("Biscuit, calm walks"));
  test("the approved refund question is allowed", async () =>
    expect(checkCopy({ ...(await goodCopy()), faqs: [{ faqId: "refunds", question: "What is your refund policy?" }] }, ctx)).toEqual([]));
});

test("injection wording is spotted, and normal dog talk is not", () => {
  expect(looksLikeInjection(caseByKey("injection").transcript)).toBe(true);
  for (const k of ["completed_unsold", "completed_sold", "support", "callback"]) expect(looksLikeInjection(caseByKey(k).transcript)).toBe(false);
  expect(looksLikeInjection("He will ignore all my instructions when he sees a dog")).toBe(false);
});

describe("purchases", () => {
  const start = new Date("2026-12-14T20:00:00Z");
  const t = (o: Partial<Transaction>): Transaction => ({ id: "t1", contactId: "c", status: "succeeded", amount: 27, amountRefunded: 0, currency: "USD", createdAt: "2026-12-14T20:20:00Z", sourceType: "funnel", sourceName: "Checkout", description: "", ...o });
  const status = (...x: Partial<Transaction>[]) => evaluatePurchases(x.map(t), "c", start).status;
  test.each([
    ["nothing", [], "none"],
    ["the $27 evaluation", [{ description: "🌐 Evaluation With Jas ($27)", createdAt: "2026-12-10T00:00:00Z" }], "none"],
    ["the evaluation on a coupon", [{ description: "🌐 Evaluation With Jas ($27)", amount: 13.5 }], "none"],
    ["the $27 self-paced program, which is training", [{ description: "Self-Paced Dog Training System" }], "purchased"],
    ["an evaluation and training on one order", [{ description: "Evaluation With Jas + Elite In-Person Package", amount: 2524 }], "purchased"],
    ["a package before the call", [{ description: "12 Session In-Person", createdAt: "2026-11-01T00:00:00Z" }], "prior_customer"],
    ["an invoice that names nothing", [{ description: "Payment for invoice 123", sourceName: "Invoice", amount: 1500 }], "unknown"],
    ["a failed payment", [{ description: "Elite In-Person", status: "failed" }], "none"],
    ["a refunded payment", [{ description: "Elite In-Person", status: "refunded" }], "none"],
    ["a pending payment", [{ description: "Elite In-Person", status: "pending" }], "unknown"],
    ["someone else's payment", [{ contactId: "other", description: "Elite In-Person" }], "unknown"],
    ["dog treats from the shop", [{ sourceType: "external", amount: 24, sourceName: "Shopify" }], "none"],
  ] as [string, Partial<Transaction>[], string][])("%s", (_, txns, want) => expect(status(...txns)).toBe(want));
});

describe("time", () => {
  test("GoHighLevel's bare timestamps are Pacific, in winter and summer", () => {
    expect(parseTimestamp("2026-12-14 12:00:00", "America/Los_Angeles")?.toISOString()).toBe("2026-12-14T20:00:00.000Z");
    expect(parseTimestamp("2026-07-14 12:00:00", "America/Los_Angeles")?.toISOString()).toBe("2026-07-14T19:00:00.000Z");
    expect(parseTimestamp("tomorrow", "America/Los_Angeles")).toBeNull();
  });
  test("durations", () => expect([parseDuration("21:34"), parseDuration("01:02:03"), parseDuration("1294"), parseDuration("long")]).toEqual([1294, 3723, 1294, null]));
  test("with no timezone on file, the hour has to work on both coasts", () => {
    const both = ["America/Los_Angeles", "America/New_York"];
    expect(nextAllowed(new Date("2026-12-14T15:00:00Z"), both, 9, 20)?.toISOString()).toBe("2026-12-14T17:00:00.000Z"); // 9am Pacific
    expect(nextAllowed(new Date("2026-12-15T01:30:00Z"), both, 9, 20)?.toISOString()).toBe("2026-12-15T17:00:00.000Z"); // past 8pm Eastern
  });
});

test("two bookings equally close to the call are not guessed between", () => {
  const at = new Date("2026-12-14T20:00:00Z");
  const a = (id: string, min: number) => ({ id, calendarId: "cal", status: "confirmed", startTime: new Date(at.getTime() + min * 60_000), assignedUserId: null, deleted: false });
  const cfg = { calendarIds: ["cal"], matchBeforeMinutes: 60, matchAfterMinutes: 180 };
  expect(matchAppointment([a("x", -2), a("y", 2)], at, cfg).kind).toBe("ambiguous");
  expect(matchAppointment([a("x", -2), a("y", 45)], at, cfg)).toMatchObject({ kind: "matched", appointment: { id: "x" } });
});

test("page tokens carry 256 random bits, and stored text is encrypted", () => {
  const tokens = new Set(Array.from({ length: 500 }, newPageToken));
  expect(tokens.size).toBe(500);
  for (const t of tokens) expect(Buffer.from(t, "base64url")).toHaveLength(32);
  const sealed = encrypt("hello");
  expect(decrypt(sealed)).toBe("hello");
  expect(() => decrypt(sealed.slice(0, -2) + "xx")).toThrow();
});

test("dashboard sessions are signed, expire, and end when the password changes", () => {
  process.env.SECONDCLOSE_DASHBOARD_PASSWORD = "a long test password";
  const s = createSession("Sam");
  expect(readSession(s)).toBe("Sam");
  expect(readSession(s, Date.now() + 8 * 86400_000)).toBeNull();
  const forged = Buffer.from(JSON.stringify({ name: "Eve", exp: Date.now() * 2 })).toString("base64url");
  expect(readSession(`${forged}.${s.split(".")[1]}`)).toBeNull();
  process.env.SECONDCLOSE_DASHBOARD_PASSWORD = "another long password";
  expect(readSession(s)).toBeNull();
  process.env.SECONDCLOSE_DASHBOARD_PASSWORD = "short";
  expect(readSession(createSession("Sam"))).toBeNull();
  delete process.env.SECONDCLOSE_DASHBOARD_PASSWORD;
});

test("dry run is the default, and production can never be a demo", () => {
  expect(getConfig().mode).toBe("DRY_RUN");
  process.env.SECONDCLOSE_MODE = "automatc";
  expect(getConfig().mode).toBe("DRY_RUN");
  delete process.env.SECONDCLOSE_MODE;
  process.env.SECONDCLOSE_DEMO = "true";
  expect(isDemo()).toBe(true);
  process.env.VERCEL_ENV = "production";
  expect(isDemo()).toBe(false);
  delete process.env.SECONDCLOSE_DEMO;
  delete process.env.VERCEL_ENV;
});

test("every approved item names its source page, and media only appears when it fits", () => {
  for (const x of [...PROGRAMS, ...FAQS, ...MEDIA]) expect(x.source).toBeTruthy();
  expect(relevantMedia(MEDIA, elite, [], [])).toEqual({ video: null, reviews: [] });
  expect(relevantMedia(MEDIA, elite, ["aggression"], []).video?.id).toBe("ba_aggression");
  expect(relevantMedia(MEDIA, elite, ["house_training"], []).video).toBeNull();
});

test("private paths cover plans and the dashboard, and nothing public", () => {
  for (const p of ["/plan/abc", "/plan", "/secondclose", "/secondclose/1/preview"]) expect(isPrivatePath(p)).toBe(true);
  for (const p of ["/", "/payment-plans", "/plans", "/in-person", "/kpi"]) expect(isPrivatePath(p)).toBe(false);
});
