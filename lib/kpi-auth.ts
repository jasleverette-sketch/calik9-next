import { createHash, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

// Password lives in the KPI_PASSWORD env var (Vercel), never in code.
export const KPI_COOKIE = "ck9_kpi";

function password(): string {
  return (process.env.KPI_PASSWORD || "").trim();
}

/** Cookie value for a signed-in browser: a hash of the password, so changing the password signs everyone out. */
export function sessionValue(): string {
  return createHash("sha256").update(`calik9-kpi:${password()}`).digest("hex");
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function passwordMatches(input: string): boolean {
  const p = password();
  return Boolean(p) && same(input.trim(), p);
}

export async function isSignedIn(): Promise<boolean> {
  if (!password()) return false;
  const v = (await cookies()).get(KPI_COOKIE)?.value || "";
  return Boolean(v) && same(v, sessionValue());
}
