import { NextResponse } from "next/server";
import { ensureCustomFields, ghl, ghlToken, LOCATION_ID, normName, slug, splitName } from "@/lib/ghl";

/**
 * Trainer & Business Mentorship application → GHL
 * (public/trainer-mentorship/index.html, served at /trainer-mentorship).
 *
 * Upserts the applicant by email, then:
 *   tags   mentorship-application, mentorship-stage-<stage>, mentorship-pay-<full|installments>,
 *          mentorship-src-<how they heard>   (added, never overwritten)
 *   field  "Mentorship: Application Summary" (all answers, usable as a merge field)
 *   note   the full application
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SUMMARY_FIELD = "Mentorship: Application Summary";

type Body = {
  name?: string;
  email?: string;
  phone?: string;
  location?: string;
  business?: string;
  social?: string;
  stage?: string;
  years?: string;
  revenue?: string;
  services?: string[];
  challenge?: string;
  goal?: string;
  why?: string;
  payment?: string;
  source?: string;
  checklist?: boolean;
  page?: string;
  website?: string; // honeypot
};

const clip = (v: unknown, n = 200) => (typeof v === "string" ? v.trim().slice(0, n) : "");

export async function GET() {
  return NextResponse.json({ configured: Boolean(ghlToken()) });
}

export async function POST(req: Request) {
  let body: Body;
  try { body = (await req.json()) as Body; } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  if (body.website) return NextResponse.json({ ok: true });

  const email = clip(body.email, 200).toLowerCase();
  const name = clip(body.name, 120);
  const digits = (body.phone || "").replace(/\D/g, "");
  const phone = digits.length === 10 ? `+1${digits}` : digits.length === 11 && digits.startsWith("1") ? `+${digits}` : digits.length > 6 ? `+${digits}` : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
  }
  if (!name) return NextResponse.json({ error: "Name is required" }, { status: 400 });
  if (!ghlToken()) return NextResponse.json({ error: "GHL_API_TOKEN not set" }, { status: 503 });

  const services = Array.isArray(body.services) ? body.services.map((s) => clip(s, 60)).filter(Boolean).slice(0, 12) : [];
  const rows: [string, string][] = [
    ["Name", name],
    ["Email", email],
    ["Phone", clip(body.phone, 40)],
    ["Location", clip(body.location, 120)],
    ["Business", clip(body.business, 120)],
    ["Instagram / website", clip(body.social, 160)],
    ["Current stage", clip(body.stage, 120)],
    ["Years training", clip(body.years, 60)],
    ["Monthly revenue", clip(body.revenue, 60)],
    ["Services", services.join(", ")],
    ["Biggest challenge", clip(body.challenge, 1500)],
    ["6-month goal", clip(body.goal, 1500)],
    ["Why now / why Cali K9", clip(body.why, 1500)],
    ["Payment option", clip(body.payment, 120)],
    ["Heard about us", clip(body.source, 120)],
    ["Qualification checklist", body.checklist ? "All 8 confirmed" : "Not confirmed"],
  ];
  const summary = rows.map(([k, v]) => `${k}: ${v || "(none)"}`);

  const byNorm = await ensureCustomFields({ [SUMMARY_FIELD]: "LARGE_TEXT" });
  const summaryId = byNorm[normName(SUMMARY_FIELD)];
  const [firstName, lastName] = splitName(name);
  const upsert = await ghl(`/contacts/upsert`, {
    method: "POST",
    body: JSON.stringify({
      locationId: LOCATION_ID,
      email,
      name,
      firstName,
      lastName,
      ...(phone ? { phone } : {}),
      ...(clip(body.business, 120) ? { companyName: clip(body.business, 120) } : {}),
      ...(summaryId ? { customFields: [{ id: summaryId, field_value: summary.join("\n") }] } : {}),
    }),
  });
  if (!upsert.ok) {
    console.error("GHL upsert failed", upsert.status, JSON.stringify(upsert.json));
    return NextResponse.json({ error: "GHL rejected the contact" }, { status: 502 });
  }
  const contactId = (upsert.json as { contact?: { id?: string } })?.contact?.id;
  if (!contactId) return NextResponse.json({ error: "No contact id from GHL" }, { status: 502 });

  const payment = /install/i.test(body.payment || "") ? "installments" : /full/i.test(body.payment || "") ? "full" : "";
  const tags = [
    "mentorship-application",
    ...(body.stage ? [`mentorship-stage-${slug(clip(body.stage, 60))}`] : []),
    ...(payment ? [`mentorship-pay-${payment}`] : []),
    ...(body.source ? [`mentorship-src-${slug(clip(body.source, 60))}`] : []),
  ];
  const tagged = await ghl(`/contacts/${contactId}/tags`, { method: "POST", body: JSON.stringify({ tags }) });
  if (!tagged.ok) console.error("GHL add tags failed", tagged.status, JSON.stringify(tagged.json));

  const when = new Date().toLocaleString("en-US", { timeZone: "America/Los_Angeles" });
  const note = await ghl(`/contacts/${contactId}/notes`, {
    method: "POST",
    body: JSON.stringify({ body: [`Trainer & Business Mentorship application: ${when} PT`, "", ...summary].join("\n") }),
  });
  if (!note.ok) console.error("GHL note failed", note.status, JSON.stringify(note.json));

  return NextResponse.json({ ok: true, contactId });
}
