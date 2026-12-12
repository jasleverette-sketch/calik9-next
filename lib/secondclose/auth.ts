import { createHmac } from "crypto";
import { cookies } from "next/headers";
import { isDemo } from "./config";
import { safeEqual, sha256 } from "./crypto";

// Staff sign-in for /secondclose: one shared password from the environment,
// plus the person's name, which is recorded with everything they do.

const COOKIE = "ck9_secondclose";
const DAYS = 7;
const MIN_LENGTH = 12;

const password = () => (process.env.SECONDCLOSE_DASHBOARD_PASSWORD || "").trim();
/** A short password could be guessed, so it counts as not set up. */
export const passwordReady = () => password().length >= MIN_LENGTH;
export const openDemo = () => isDemo() && !password();

const sign = (body: string) => createHmac("sha256", sha256(`secondclose-dashboard:${password()}`)).update(body).digest("base64url");

/** Signed, expiring cookie value. Changing the password signs everyone out. */
export function createSession(name: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ name: name.slice(0, 40), exp: now + DAYS * 86400_000 })).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function readSession(value: string, now = Date.now()): string | null {
  const [body, sig] = value.split(".");
  if (!passwordReady() || !body || !sig || !safeEqual(sig, sign(body))) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString()) as { name: string; exp: number };
    return s.exp > now && s.name ? s.name : null;
  } catch {
    return null;
  }
}

export const passwordMatches = (input: string) => passwordReady() && safeEqual(input.trim(), password());

/** Name of the signed-in person, or null. */
export async function staffName(): Promise<string | null> {
  if (openDemo()) return "Demo";
  return readSession((await cookies()).get(COOKIE)?.value || "");
}

export async function startSession(name: string) {
  (await cookies()).set(COOKIE, createSession(name), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/secondclose", maxAge: DAYS * 86400,
  });
}

export async function endSession() {
  (await cookies()).delete({ name: COOKIE, path: "/secondclose" });
}
