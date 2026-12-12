import { NextResponse } from "next/server";
import { start } from "workflow/api";
import { safeEqual } from "@/lib/secondclose/crypto";
import { getDeps } from "@/lib/secondclose/deps";
import { describeError } from "@/lib/secondclose/errors";
import { runMaintenance } from "@/lib/secondclose/maintenance";
import { processCallWorkflow } from "@/workflows/secondclose";

// Daily (vercel.json cron): clears expired transcripts, applies retention,
// records purchases made after a follow-up, and restarts calls that got stuck.

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret || !safeEqual(req.headers.get("authorization") || "", `Bearer ${secret}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!process.env.SECONDCLOSE_DATABASE_URL) return NextResponse.json({ skipped: "not configured" });
  try {
    const { stuckCalls, ...counts } = await runMaintenance(await getDeps());
    for (const id of stuckCalls) await start(processCallWorkflow, [id]);
    return NextResponse.json({ ...counts, restarted: stuckCalls.length });
  } catch (e) {
    const { code } = describeError(e);
    console.error("[secondclose] maintenance failed:", code);
    return NextResponse.json({ error: code }, { status: 502 });
  }
}
