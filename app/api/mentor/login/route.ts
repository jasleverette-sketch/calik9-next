import { NextRequest, NextResponse } from "next/server";
import { codeIsValid, newSession, sessionCookie } from "@/lib/ask-jas/mentor-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Slows down code guessing a little (per server instance).
const tries = new Map<string, { at: number; n: number }>();

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const t = tries.get(ip);
  const n = t && Date.now() - t.at < 15 * 60_000 ? t.n : 0;
  if (n >= 10) return NextResponse.json({ ok: false, error: "Too many tries. Wait 15 minutes." }, { status: 429 });

  let code = "";
  try {
    code = String((await req.json())?.code ?? "");
  } catch {}
  if (!process.env.MENTOR_ACCESS_CODE) return NextResponse.json({ ok: false, error: "Mentor access isn't switched on yet." }, { status: 503 });
  if (!codeIsValid(code)) {
    tries.set(ip, { at: t?.at && n ? t.at : Date.now(), n: n + 1 });
    return NextResponse.json({ ok: false, error: "That code didn't work. Check it with the Cali K9 team." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.headers.set("set-cookie", sessionCookie(newSession()));
  return res;
}
