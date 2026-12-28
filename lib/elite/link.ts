import { createHmac, timingSafeEqual } from "crypto";

// A client's link is their GHL contact id plus a signature only this server can
// make, so links can't be guessed and no database is needed. Changing
// ELITE_PORTAL_SECRET breaks every link already sent.

function sign(contactId: string): string {
  const secret = (process.env.ELITE_PORTAL_SECRET || "").trim();
  if (secret.length < 32) throw new Error("ELITE_PORTAL_SECRET must be at least 32 characters");
  return createHmac("sha256", secret).update(`elite-portal:${contactId}`).digest("base64url").slice(0, 32);
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const makeToken = (contactId: string) => `${contactId}.${sign(contactId)}`;

export function readToken(token: string): string | null {
  const m = /^([A-Za-z0-9]{10,40})\.([A-Za-z0-9_-]{32})$/.exec(token);
  return m && safeEqual(m[2], sign(m[1])) ? m[1] : null;
}
