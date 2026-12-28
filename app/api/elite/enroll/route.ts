import { NextResponse } from "next/server";
import { ghlBackend, saveEnrollment } from "@/lib/elite/backend";
import { TAGS } from "@/lib/elite/config";
import { makeToken, safeEqual } from "@/lib/elite/link";

/**
 * Called by a GHL workflow webhook when someone buys Elite in-person.
 * Creates their private link, saves it to the "Elite Portal Link" field, then
 * adds the elite-portal tag. Start the welcome email from that tag, so the link
 * is always there first. Safe to call twice.
 *
 * Header x-elite-secret must equal ELITE_ENROLL_SECRET.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const secret = (process.env.ELITE_ENROLL_SECRET || "").trim();
  if (secret.length < 16 || !safeEqual(req.headers.get("x-elite-secret") || "", secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { contact_id?: unknown; contactId?: unknown };
  const id = body.contact_id ?? body.contactId;
  if (typeof id !== "string" || !/^[A-Za-z0-9]{10,40}$/.test(id)) {
    return NextResponse.json({ error: "contact_id is required" }, { status: 400 });
  }
  try {
    await saveEnrollment(id, `https://calik9.com/my-elite/${makeToken(id)}`);
    await ghlBackend(id).addTag(TAGS.access);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("elite-portal enroll", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Enrollment failed" }, { status: 502 });
  }
}
