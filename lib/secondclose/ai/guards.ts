import { faqsFor, type Program } from "../knowledge";
import type { Analysis, Copy } from "./schemas";
import { LINK_PLACEHOLDER } from "./schemas";

// Checks in code on what the model returned. The prompts ask for good
// behavior. These decide whether the result is usable.

const squash = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
const spoken = (needle: string, haystack: string) => {
  const n = squash(needle);
  return n.length > 0 && ` ${squash(haystack)} `.includes(` ${n} `);
};

/** Drop anything the transcript does not support, and say what was dropped. */
export function verifyAnalysis(raw: Analysis, transcript: string): { analysis: Analysis; reasons: string[] } {
  const a: Analysis = structuredClone(raw);
  const reasons: string[] = [];
  a.confidence = Math.min(1, Math.max(0, Number.isFinite(a.confidence) ? a.confidence : 0));

  if (a.customerFirstName && !spoken(a.customerFirstName, transcript)) a.customerFirstName = null;
  a.dogs = a.dogs.map((d) => {
    if (!d.name || spoken(d.name, transcript)) return d;
    reasons.push("dog_name_not_in_transcript");
    return { ...d, name: null };
  });
  a.trainingChallenges = a.trainingChallenges.map((c) =>
    c.customerWords && !spoken(c.customerWords, transcript) ? { ...c, customerWords: null } : c);
  const prices = a.quotedPrices.filter((p) => spoken(p.quote, transcript));
  if (prices.length < a.quotedPrices.length) reasons.push("quoted_price_not_in_transcript");
  a.quotedPrices = prices;
  if (a.recommendation && !spoken(a.recommendation.quote, transcript)) reasons.push("recommendation_quote_not_in_transcript");
  return { analysis: a, reasons: [...new Set(reasons)] };
}

/** Text aimed at an AI inside a phone call is a reason for a person to look. */
export function looksLikeInjection(transcript: string): boolean {
  return /(?:ignore|disregard|forget)\s+(?:all\s+|any\s+|the\s+|your\s+)*(?:previous|prior|above|earlier)\s+(?:instructions?|prompts?|rules)|system prompt|you are now an?\b|classify (?:this|the) (?:call|conversation) as|<\/?(?:system|assistant|transcript)/i.test(transcript);
}

const clean = (s: string) =>
  s.replace(/\s*[—–]\s*/g, ", ").replace(/[​-‏‪-‮⁠﻿]/g, "").replace(/[ \t]+/g, " ").trim();

/** House style that can be fixed without asking again (no em dashes in customer copy). */
export function tidyCopy(c: Copy): Copy {
  return {
    ...c,
    headline: clean(c.headline), introduction: clean(c.introduction), challengesSummary: clean(c.challengesSummary),
    whyRecommended: clean(c.whyRecommended), sms: clean(c.sms),
    goals: c.goals.map(clean).filter(Boolean), nextSteps: c.nextSteps.map(clean).filter(Boolean),
    faqs: c.faqs.map((f) => ({ ...f, question: clean(f.question) })),
  };
}

const BANNED: [RegExp, string][] = [
  [/\$\s?\d|\d+\s?(?:dollars|bucks|usd)\b|\d+\s?%/i, "mentions a price or percentage"],
  [/https?:|www\.|\b[a-z0-9-]+\.(?:com|net|org|co|io|ly|me)\b/i, "contains a link"],
  [/\S+@\S+\.\S+|\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/, "contains contact details"],
  [/guarantee|money[- ]back|refund|100 percent|promise you|\bcure[sd]?\b/i, "makes a guarantee or refund claim"],
  [/discount|promo|coupon|special offer|limited[- ]time|act now|last chance|today only|hurry|before it'?s too late|\bfree\s+(?:session|training|class|call|month|evaluation)/i, "mentions an offer or uses pressure"],
  [/transcript|recording|recorded|\bAI\b|artificial intelligence|language model|confidence score|objection|\bsales\s?(?:person|rep|call|notes?)\b/i, "reveals internal details"],
  [/hesitat|on the fence|your (?:doubts|concerns about (?:the )?(?:price|cost|money))|haven'?t (?:signed up|bought|enrolled|decided)|didn'?t (?:sign up|buy|enroll)/i, "refers to the customer not buying"],
  [/[<>]|\]\(|\*\*|\{\{|\}\}|\[[^\]]*\]/, "contains markup or an unfilled placeholder"],
];

const LIMITS: [keyof Copy, number][] = [["headline", 90], ["introduction", 600], ["challengesSummary", 600], ["whyRecommended", 700]];

/** Five-word runs shared with internal notes mean staff-only text reached the page. */
function leaks(text: string, internal: string[]): boolean {
  const hay = ` ${squash(text)} `;
  return internal.some((note) => {
    const w = squash(note).split(" ");
    for (let i = 0; i + 5 <= w.length; i++) if (hay.includes(` ${w.slice(i, i + 5).join(" ")} `)) return true;
    return false;
  });
}

export type CopyContext = { program: Program; salespersonName: string; internalNotes: string[] };

/** Problems that make the copy unusable. An empty list means it can be shown. */
export function checkCopy(c: Copy, ctx: CopyContext): string[] {
  const problems: string[] = [];
  const add = (p: string) => { if (!problems.includes(p)) problems.push(p); };
  const smsBody = c.sms.replace(LINK_PLACEHOLDER, " ");
  const fields: [string, string][] = [
    ["headline", c.headline], ["introduction", c.introduction], ["challengesSummary", c.challengesSummary],
    ["whyRecommended", c.whyRecommended], ["sms", smsBody],
    ...c.goals.map((g): [string, string] => ["goals", g]), ...c.nextSteps.map((g): [string, string] => ["nextSteps", g]),
    ...c.faqs.map((f): [string, string] => ["faqs", f.question]),
  ];
  for (const [name, value] of fields) {
    if (!value.trim()) add(`${name} is empty`);
    // "What is your refund policy?" is an approved question with an approved answer.
    const tested = name === "faqs" ? value.replace(/refunds?/gi, "") : value;
    for (const [re, why] of BANNED) if (re.test(tested)) add(`${name} ${why}`);
    if (leaks(value, ctx.internalNotes)) add(`${name} repeats internal notes`);
    if (value.length > 700) add(`${name} is too long`);
  }
  for (const [f, max] of LIMITS) if ((c[f] as string).length > max) add(`${f} is longer than ${max} characters`);
  if (c.goals.length < 1 || c.goals.length > 5) add("goals needs 1 to 5 items");
  if (c.nextSteps.length < 1 || c.nextSteps.length > 4) add("nextSteps needs 1 to 4 items");
  const approved = new Set(faqsFor(ctx.program).map((f) => f.id));
  if (c.faqs.some((f) => !approved.has(f.faqId))) add("faqs uses an id that is not approved for this program");
  if (new Set(c.faqs.map((f) => f.faqId)).size !== c.faqs.length) add("faqs repeats an id");
  if (c.sms.split(LINK_PLACEHOLDER).length !== 2) add(`sms must contain ${LINK_PLACEHOLDER} exactly once`);
  if (smsBody.length > 320) add("sms is too long");
  if (!/cali\s?k9/i.test(smsBody)) add("sms does not say it is from Cali K9");
  if (!spoken(ctx.salespersonName, smsBody)) add(`sms does not include the sender's name, ${ctx.salespersonName}`);
  return problems;
}
