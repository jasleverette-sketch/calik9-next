import { ghlBackend, type Backend } from "./backend";
import { demoBackend } from "./demo";
import { readToken } from "./link";

/** The client behind a private link, or null when the link isn't valid. */
export function openPortal(token: string): Backend | null {
  const demo = demoBackend(token);
  if (demo) return demo;
  if (!process.env.ELITE_PORTAL_SECRET) return null;
  const contactId = readToken(token);
  return contactId ? ghlBackend(contactId) : null;
}
