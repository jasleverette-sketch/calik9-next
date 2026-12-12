import { NextResponse } from "next/server";
import { start } from "workflow/api";
import { getConfig } from "@/lib/secondclose/config";
import { getDb } from "@/lib/secondclose/db";
import { describeError } from "@/lib/secondclose/errors";
import { storeCall } from "@/lib/secondclose/ingest";
import { authorized, describeShape, MAX_BODY_BYTES, normalize, parseBody } from "@/lib/secondclose/webhook";
import { processCallWorkflow } from "@/workflows/secondclose";

// GoHighLevel "Transcript Generated" workflow -> Webhook action -> here.
// Checks, stores and answers in well under a second. The work happens in
// processCallWorkflow. Nothing from the payload is ever logged.

export const dynamic = "force-dynamic";

const reply = (status: number, body: Record<string, unknown>) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const cfg = getConfig();
  if (!authorized(req.headers, cfg)) return reply(401, { error: "unauthorized" });
  if (Number(req.headers.get("content-length") || 0) > MAX_BODY_BYTES) return reply(413, { error: "too_large" });
  const raw = await req.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return reply(413, { error: "too_large" });

  const body = parseBody(raw, req.headers.get("content-type") || "");
  const result = body ? normalize(body, cfg) : ({ ok: false, reason: "unreadable_body" } as const);

  try {
    const db = await getDb();
    if (cfg.inspectPayloads) {
      await db.query("insert into secondclose.webhook_shapes (shape, accepted, reason) values ($1::text::jsonb,$2,$3)",
        [JSON.stringify(body ? describeShape(body) : "unreadable"), result.ok, result.ok ? null : result.reason]);
    }
    if (!result.ok) return reply(result.reason === "unexpected_location" ? 403 : 400, { error: result.reason });

    const stored = await storeCall(db, cfg, result.call, new Date());
    if (stored.start) {
      const run = await start(processCallWorkflow, [stored.id]);
      await db.query("update secondclose.call_events set workflow_run_id = coalesce(workflow_run_id, $2) where id = $1", [stored.id, run.runId]);
    }
    return reply(stored.duplicate ? 200 : 202, { ok: true, duplicate: stored.duplicate });
  } catch (e) {
    console.error("[secondclose] webhook could not be stored:", describeError(e).code);
    return reply(503, { error: "temporarily_unavailable" }); // a redelivery picks it up again
  }
}
