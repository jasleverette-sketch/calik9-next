import { getDb } from "@/lib/secondclose/db";
import { recordEngagement } from "@/lib/secondclose/page";

// Interactions from /plan pages. Always answers 204, so it can't be used to
// find out whether a link is real. The token travels in the body, not the URL.

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const raw = await req.text();
    if (raw.length < 1000) {
      const b = JSON.parse(raw) as Record<string, unknown>;
      await recordEngagement(await getDb(), { token: b.token, session: b.session, type: b.type, value: b.value }, new Date());
    }
  } catch {
    // Malformed or unavailable. The visitor never needs to know.
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
