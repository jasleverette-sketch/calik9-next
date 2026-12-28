import { NextResponse } from "next/server";
import { keepDemo, openPortal } from "@/lib/elite/open";
import { act, getState, monthSlots, PortalError, type Action } from "@/lib/elite/portal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Ctx = { params: Promise<{ token: string }> };

const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

async function handle(run: () => Promise<unknown>) {
  try {
    const result = await run();
    return result === null ? reply({ error: "This link isn't active. Please contact the team." }, 404) : reply(result);
  } catch (e) {
    if (e instanceof PortalError) return reply({ error: e.message }, 409);
    console.error("elite-portal", e instanceof Error ? e.message : e);
    return reply({ error: "Something went wrong on our side. Please try again in a minute." }, 502);
  }
}

/** ?type=beginner&month=2027-01 → open times. Without them → the client's current state. */
export async function GET(req: Request, { params }: Ctx) {
  const b = await openPortal((await params).token);
  const q = new URL(req.url).searchParams;
  return handle(async () => {
    if (!b) return null;
    if (!q.has("month")) return getState(b);
    const slots = await monthSlots(b, q.get("type"), q.get("month") || "");
    return slots && { slots };
  });
}

export async function POST(req: Request, { params }: Ctx) {
  const { token } = await params;
  const b = await openPortal(token);
  const body = (await req.json().catch(() => null)) as Action | null;
  return handle(async () => {
    const result = b && body && typeof body === "object" ? await act(b, body) : null;
    await keepDemo(token, b);
    return result;
  });
}
