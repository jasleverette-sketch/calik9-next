import { ghlBackend, type Backend } from "./backend";
import { cookies } from "next/headers";
import { demoBackend, demoCookie, isDemo } from "./demo";
import { readToken } from "./link";

/** The client behind a private link, or null when the link isn't valid. */
export async function openPortal(token: string): Promise<Backend | null> {
  if (isDemo(token)) return demoBackend(token, (await cookies()).get(demoCookie(token))?.value);
  if (!process.env.ELITE_PORTAL_SECRET) return null;
  const contactId = readToken(token);
  return contactId ? ghlBackend(contactId) : null;
}

/** Remembers what a visitor did on a sample page. Does nothing for real clients. */
export async function keepDemo(token: string, b: Backend | null) {
  if (!isDemo(token) || !b || !("save" in b)) return;
  (await cookies()).set(demoCookie(token), (b.save as () => string)(), { maxAge: 3600, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
}
