import { createHmac, timingSafeEqual } from "node:crypto";

/** Mentee access: a shared cohort code (Vercel env MENTOR_ACCESS_CODE, comma-separated for several) unlocks a signed 30-day cookie. */

export const MENTOR_COOKIE = "mentor_ok";
const DAYS = 30;

function sign(v: string) {
  return createHmac("sha256", process.env.ASK_JAS_LIBRARY_KEY || "dev").update(`mentor:${v}`).digest("base64url").slice(0, 32);
}

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function codeIsValid(code: string): boolean {
  const codes = (process.env.MENTOR_ACCESS_CODE || "").split(",").map((c) => c.trim()).filter(Boolean);
  const given = code.trim().toLowerCase();
  return codes.some((c) => same(c.toLowerCase(), given));
}

export function newSession(): string {
  const exp = String(Date.now() + DAYS * 86400_000);
  return `${exp}.${sign(exp)}`;
}

export function sessionIsValid(value: string | undefined): boolean {
  if (!value) return false;
  const [exp, sig] = value.split(".");
  if (!exp || !sig || !same(sign(exp), sig)) return false;
  return Number(exp) > Date.now();
}

export function sessionCookie(value: string) {
  return `${MENTOR_COOKIE}=${value}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}
