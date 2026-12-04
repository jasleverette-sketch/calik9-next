/**
 * KPI report for /kpi: evaluations sold and Meta ad spend by day.
 *
 * - Evaluation = a GHL payment with status "succeeded" from the eval checkout
 *   (failed, refunded and pending payments are left out). Every eval page (all
 *   cities) books through one checkout: "2-Step Eval Survey" since 2026-10-24,
 *   "Evaluation Cart - Website" before that.
 * - Meta spend = the whole Cali K9 ad account (act_1367044883903278), all campaigns.
 * - Days are Pacific time. The report covers complete days only and moves
 *   forward once a day at 8am Pacific (so "yesterday" is final when it appears).
 *
 * Tokens: GHL_API_TOKEN (View Payment Transactions scope), META_ACCESS_TOKEN (ads_read).
 */
import { unstable_cache } from "next/cache";
import { ghlToken, GHL_LOCATION_ID } from "@/lib/ghl-purchase-verify";

const GHL = "https://services.leadconnectorhq.com";
const META = "https://graph.facebook.com/v26.0";
const AD_ACCOUNT = "act_1367044883903278";
const EVAL_SOURCES = new Set(["2-Step Eval Survey", "Evaluation Cart - Website"]);
const TZ = "America/Los_Angeles";
export const REFRESH_HOUR = 8; // 8am Pacific
export const RANGES = [30, 60, 90] as const;
export type Range = (typeof RANGES)[number];

export type Day = { date: string; evals: number; revenue: number; spend: number };
export type KpiReport = {
  from: string;
  to: string;
  generatedAt: string;
  days: Day[]; // oldest first
  warnings: string[];
};

const pacificDate = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Last complete Pacific day shown: yesterday once it's past 8am Pacific, else the day before. */
export function reportEndDate(now = new Date()): string {
  const shifted = new Date(now.getTime() - REFRESH_HOUR * 3600 * 1000);
  return addDays(pacificDate(shifted), -1);
}

type Txn = { status?: string; amount?: number; amountRefunded?: number; createdAt: string; entitySourceName?: string };

async function evalPayments(from: string, to: string): Promise<Map<string, { evals: number; revenue: number }>> {
  const token = ghlToken();
  if (!token) throw new Error("GHL_API_TOKEN is not set");
  // Pull a day wider on each side (UTC), then bucket by Pacific date.
  const startAt = `${addDays(from, -1)}T00:00:00.000Z`;
  const endAt = `${addDays(to, 2)}T00:00:00.000Z`;
  const out = new Map<string, { evals: number; revenue: number }>();
  for (let offset = 0; offset < 20000; offset += 100) {
    const url = `${GHL}/payments/transactions?altId=${GHL_LOCATION_ID}&altType=location&limit=100&offset=${offset}&startAt=${startAt}&endAt=${endAt}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Version: "2021-07-28", Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`GHL transactions ${res.status}`);
    const rows = ((await res.json()) as { data?: Txn[] }).data || [];
    for (const t of rows) {
      if (!EVAL_SOURCES.has(t.entitySourceName || "") || t.status !== "succeeded") continue;
      const day = pacificDate(new Date(t.createdAt));
      if (day < from || day > to) continue;
      const cur = out.get(day) || { evals: 0, revenue: 0 };
      cur.evals += 1;
      cur.revenue += (t.amount || 0) - (t.amountRefunded || 0);
      out.set(day, cur);
    }
    if (rows.length < 100) break;
  }
  return out;
}

async function metaSpend(from: string, to: string): Promise<Map<string, number>> {
  const token = (process.env.META_ACCESS_TOKEN || "").trim().replace(/^["']|["']$/g, "");
  if (!token) throw new Error("META_ACCESS_TOKEN is not set");
  const out = new Map<string, number>();
  const q = new URLSearchParams({
    level: "account",
    fields: "spend",
    time_increment: "1",
    time_range: JSON.stringify({ since: from, until: to }),
    limit: "500",
  });
  let url: string | undefined = `${META}/${AD_ACCOUNT}/insights?${q}`;
  while (url) {
    const res: Response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const json = (await res.json()) as {
      data?: { date_start: string; spend: string }[];
      paging?: { next?: string };
      error?: { message?: string };
    };
    if (!res.ok) throw new Error(`Meta insights ${res.status}: ${json.error?.message || ""}`);
    for (const r of json.data || []) out.set(r.date_start, (out.get(r.date_start) || 0) + Number(r.spend || 0));
    url = json.paging?.next;
  }
  return out;
}

async function build(to: string, range: Range): Promise<KpiReport> {
  const from = addDays(to, -(range - 1));
  const warnings: string[] = [];
  const [evals, spend] = await Promise.all([
    evalPayments(from, to).catch((e) => {
      warnings.push(`Evaluations could not be loaded (${e instanceof Error ? e.message : e}).`);
      return new Map<string, { evals: number; revenue: number }>();
    }),
    metaSpend(from, to).catch((e) => {
      warnings.push(`Meta spend could not be loaded (${e instanceof Error ? e.message : e}).`);
      return new Map<string, number>();
    }),
  ]);
  if (warnings.length) console.error("kpi-report", warnings);
  const days: Day[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const e = evals.get(d);
    days.push({ date: d, evals: e?.evals || 0, revenue: Math.round((e?.revenue || 0) * 100) / 100, spend: Math.round((spend.get(d) || 0) * 100) / 100 });
  }
  if (warnings.length) throw Object.assign(new Error(warnings.join(" ")), { partial: { from, to, generatedAt: new Date().toISOString(), days, warnings } });
  return { from, to, generatedAt: new Date().toISOString(), days, warnings };
}

// Cached per (end date, range): the end date only moves at 8am Pacific, so each
// report is pulled once per day and then served from cache. Failed pulls are not cached.
const cached = unstable_cache(build, ["kpi-report-v2"], { revalidate: 60 * 60 * 24 });

export async function getKpiReport(range: Range, now = new Date()): Promise<KpiReport> {
  const to = reportEndDate(now);
  try {
    return await cached(to, range);
  } catch (e) {
    const partial = (e as { partial?: KpiReport }).partial;
    if (partial) return partial;
    throw e;
  }
}
