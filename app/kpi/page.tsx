import type { Metadata } from "next";
import Link from "next/link";
import { isSignedIn } from "@/lib/kpi-auth";
import { getKpiReport, RANGES, type Day, type Range } from "@/lib/kpi-report";
import { signIn, signOut } from "./actions";

export const metadata: Metadata = {
  title: "KPI",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = new Intl.NumberFormat("en-US");

function dayLabel(date: string, weekday = true) {
  const d = new Date(`${date}T12:00:00Z`);
  return d.toLocaleDateString("en-US", { timeZone: "UTC", ...(weekday ? { weekday: "short" } : {}), month: "short", day: "numeric" });
}
const cpe = (spend: number, evals: number) => (evals ? usd2.format(spend / evals) : "–");

type Block = { from: string; to: string; days: number; evals: number; spend: number; revenue: number };
function sum(days: Day[]): Block {
  return {
    from: days[0]?.date || "",
    to: days[days.length - 1]?.date || "",
    days: days.length,
    evals: days.reduce((s, d) => s + d.evals, 0),
    spend: days.reduce((s, d) => s + d.spend, 0),
    revenue: days.reduce((s, d) => s + d.revenue, 0),
  };
}
/** 7-day blocks counted back from the newest day; newest first. The oldest block may be short. */
function weeks(days: Day[]): Block[] {
  const out: Block[] = [];
  for (let end = days.length; end > 0; end -= 7) out.push(sum(days.slice(Math.max(0, end - 7), end)));
  return out;
}

function Change({ now, before, lowerIsBetter = false, neutral = false }: { now: number; before: number; lowerIsBetter?: boolean; neutral?: boolean }) {
  if (!before) return null;
  const pct = Math.round(((now - before) / before) * 100);
  const good = lowerIsBetter ? pct < 0 : pct > 0;
  const color = pct === 0 || neutral ? "text-ink" : good ? "text-green-500" : "text-red-500";
  return <span className={`font-semibold ${color}`}>{pct > 0 ? "+" : pct < 0 ? "−" : ""}{Math.abs(pct)}%</span>;
}

function Card({ label, value, sub }: { label: string; value: string; sub: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-white p-5 shadow-sm">
      <div className="font-ui text-xs font-bold uppercase tracking-[2px] text-gray-muted">{label}</div>
      <div className="mt-1 font-display text-4xl leading-none text-ink">{value}</div>
      <div className="mt-2 text-sm text-gray-muted">{sub}</div>
    </div>
  );
}

function DayTable({ rows }: { rows: Day[] }) {
  return (
    <div className="mt-3 overflow-x-auto rounded-lg border border-border bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-cream font-ui text-xs uppercase tracking-[1.5px] text-gray-muted">
          <tr>
            <th className="px-4 py-3">Day</th>
            <th className="px-4 py-3 text-right">Evaluations</th>
            <th className="px-4 py-3 text-right">Meta spend</th>
            <th className="px-4 py-3 text-right">Cost per eval</th>
            <th className="px-4 py-3 text-right">Eval revenue</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d, i) => (
            <tr key={d.date} className={i > 0 && i % 7 === 0 ? "border-t-2 border-blue-100" : "border-t border-border"}>
              <td className="px-4 py-2.5 whitespace-nowrap">{dayLabel(d.date)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{num.format(d.evals)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{usd0.format(d.spend)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{cpe(d.spend, d.evals)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{usd0.format(d.revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Chart({ days }: { days: Day[] }) {
  const W = 760, left = 52, right = 8, top = 22, h = 120, gap = 34, bottom = 22;
  const H = top + h + gap + h + bottom;
  const maxE = Math.max(5, ...days.map((d) => d.evals));
  const maxS = Math.max(500, ...days.map((d) => d.spend));
  const eTop = Math.ceil(maxE / 5) * 5;
  const sTop = Math.ceil(maxS / 1000) * 1000;
  const slot = (W - left - right) / days.length;
  const bw = Math.max(2, slot * 0.72);
  const x = (i: number) => left + i * slot + (slot - bw) / 2;
  const y2 = top + h + gap;
  const tickEvery = days.length > 45 ? 14 : 7;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Evaluations sold and Meta spend by day">
      <text x={left} y={14} className="fill-ink font-ui text-[12px] font-bold">Evaluations sold</text>
      <text x={left} y={y2 - 10} className="fill-ink font-ui text-[12px] font-bold">Meta spend</text>
      {[0, 0.5, 1].map((f) => (
        <g key={`e${f}`}>
          <line x1={left} x2={W - right} y1={top + h - f * h} y2={top + h - f * h} stroke="rgba(0,0,0,0.08)" />
          <text x={left - 6} y={top + h - f * h + 4} textAnchor="end" className="fill-gray-muted text-[11px]">{num.format(Math.round(f * eTop))}</text>
          <line x1={left} x2={W - right} y1={y2 + h - f * h} y2={y2 + h - f * h} stroke="rgba(0,0,0,0.08)" />
          <text x={left - 6} y={y2 + h - f * h + 4} textAnchor="end" className="fill-gray-muted text-[11px]">{usd0.format(f * sTop)}</text>
        </g>
      ))}
      {days.map((d, i) => {
        const eh = (d.evals / eTop) * h;
        const sh = (d.spend / sTop) * h;
        const tip = `${dayLabel(d.date)}: ${d.evals} evals, ${usd0.format(d.spend)} spend, ${cpe(d.spend, d.evals)} per eval`;
        return (
          <g key={d.date}>
            <title>{tip}</title>
            <rect x={left + i * slot} y={top} width={slot} height={y2 + h - top} fill="transparent" />
            <rect x={x(i)} y={top + h - eh} width={bw} height={eh} rx={2} fill="#1A3FAB" />
            <rect x={x(i)} y={y2 + h - sh} width={bw} height={sh} rx={2} fill="#93b4ff" />
          </g>
        );
      })}
      {days.map((d, i) =>
        (days.length - 1 - i) % tickEvery === 0 ? (
          <text key={`t${d.date}`} x={x(i) + bw / 2} y={H - 6} textAnchor="middle" className="fill-gray-muted text-[11px]">{dayLabel(d.date, false)}</text>
        ) : null,
      )}
    </svg>
  );
}

function Login({ error }: { error: boolean }) {
  return (
    <section className="flex min-h-[70vh] items-center justify-center bg-off px-4 pb-14 pt-[108px]">
      <form action={signIn} className="w-full max-w-sm rounded-lg border border-border bg-white p-8 shadow-md">
        <h1 className="font-display text-4xl text-ink">KPI</h1>
        <p className="mt-1 text-sm text-gray-muted">Enter the password to view this page.</p>
        <label htmlFor="kpi-password" className="mt-6 block font-ui text-xs font-bold uppercase tracking-[2px] text-gray-muted">Password</label>
        <input id="kpi-password" name="password" type="password" autoComplete="current-password" required autoFocus
          className="mt-2 w-full rounded-md border border-blue-100 px-3 py-2 text-ink outline-none focus:border-blue-500" />
        {error && <p className="mt-2 text-sm font-semibold text-red-500">Wrong password. Try again.</p>}
        <button type="submit" className="btn btn-blue mt-6 w-full">View KPIs</button>
      </form>
    </section>
  );
}

export default async function KpiPage({ searchParams }: { searchParams: Promise<{ error?: string; days?: string }> }) {
  const sp = await searchParams;
  if (!(await isSignedIn())) return <Login error={sp.error === "1"} />;

  const range: Range = (RANGES as readonly number[]).includes(Number(sp.days)) ? (Number(sp.days) as Range) : 30;
  const report = await getKpiReport(range);
  const days = report.days;
  const blocks = weeks(days);
  const last7 = blocks[0];
  const prev7 = blocks[1];
  const total = sum(days);
  const newestFirst = [...days].reverse();

  return (
    <section className="bg-off px-4 pb-14 pt-[108px] md:pt-[124px]">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-5xl leading-none text-ink">Evaluations vs Meta spend</h1>
            <p className="mt-2 text-sm text-gray-muted">
              Through {dayLabel(report.to)}. Updates every day at 8am Pacific with the day before.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {RANGES.map((r) => (
              <Link key={r} href={`/kpi?days=${r}`}
                className={`rounded-full px-4 py-1.5 font-ui text-sm font-bold ${r === range ? "bg-blue-500 text-white" : "border border-blue-100 bg-white text-blue-500"}`}>
                {r} days
              </Link>
            ))}
            <form action={signOut}>
              <button type="submit" className="ml-2 text-sm text-gray-muted underline">Sign out</button>
            </form>
          </div>
        </div>

        {report.warnings.length > 0 && (
          <div className="mt-6 rounded-md border border-red-500 bg-white p-4 text-sm text-red-700">
            {report.warnings.map((w) => <p key={w}>{w}</p>)}
          </div>
        )}

        <h2 className="mt-10 font-display text-3xl text-ink">Last 7 days</h2>
        <p className="text-sm text-gray-muted">Newest first.</p>
        <DayTable rows={newestFirst.slice(0, 7)} />

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card label="Evaluations, last 7 days" value={num.format(last7.evals)}
            sub={prev7 && <><Change now={last7.evals} before={prev7.evals} /> vs {num.format(prev7.evals)} the 7 days before</>} />
          <Card label="Meta spend, last 7 days" value={usd0.format(last7.spend)}
            sub={prev7 && <><Change now={last7.spend} before={prev7.spend} neutral /> vs {usd0.format(prev7.spend)} the 7 days before</>} />
          <Card label="Cost per eval, last 7 days" value={cpe(last7.spend, last7.evals)}
            sub={prev7 && prev7.evals > 0 && last7.evals > 0 && <><Change now={last7.spend / last7.evals} before={prev7.spend / prev7.evals} lowerIsBetter /> vs {cpe(prev7.spend, prev7.evals)} the 7 days before</>} />
          <Card label={`Last ${range} days`} value={`${num.format(total.evals)} evals`}
            sub={<>{usd0.format(total.spend)} spend · {cpe(total.spend, total.evals)} per eval</>} />
        </div>

        <h2 className="mt-12 font-display text-3xl text-ink">Every 7 days</h2>
        <p className="text-sm text-gray-muted">Newest first. Each block ends on a {dayLabel(report.to).split(",")[0]}.</p>
        <div className="mt-3 overflow-x-auto rounded-lg border border-border bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-cream font-ui text-xs uppercase tracking-[1.5px] text-gray-muted">
              <tr>
                <th className="px-4 py-3">7 days</th>
                <th className="px-4 py-3 text-right">Evaluations</th>
                <th className="px-4 py-3 text-right">Meta spend</th>
                <th className="px-4 py-3 text-right">Cost per eval</th>
                <th className="px-4 py-3 text-right">Evals per day</th>
                <th className="px-4 py-3 text-right">Eval revenue</th>
              </tr>
            </thead>
            <tbody>
              {blocks.map((b, i) => (
                <tr key={b.from} className={`border-t border-border ${i === 0 ? "font-semibold" : ""}`}>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {dayLabel(b.from, false)} to {dayLabel(b.to, false)}
                    {b.days < 7 && <span className="ml-2 rounded bg-cream px-1.5 py-0.5 text-xs text-gray-muted">{b.days} days</span>}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{num.format(b.evals)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{usd0.format(b.spend)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{cpe(b.spend, b.evals)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{(b.evals / b.days).toFixed(1)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{usd0.format(b.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mt-12 font-display text-3xl text-ink">By day</h2>
        <p className="text-sm text-gray-muted">Point at a day to see its numbers.</p>
        <div className="mt-3 rounded-lg border border-border bg-white p-4 shadow-sm">
          <Chart days={days} />
        </div>

        <h2 className="mt-12 font-display text-3xl text-ink">Every day</h2>
        <p className="text-sm text-gray-muted">All {range} days, newest first.</p>
        <DayTable rows={newestFirst} />

        <details className="mt-10 text-sm text-gray-muted">
          <summary className="cursor-pointer font-semibold text-ink">How these are counted</summary>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            <li>Evaluation: a successful payment through the GHL eval checkout that every city&rsquo;s eval page uses (&ldquo;2-Step Eval Survey&rdquo; since Oct 24, &ldquo;Evaluation Cart - Website&rdquo; before that). Failed, refunded and pending payments are not counted.</li>
            <li>Meta spend: the whole Cali K9 ad account, every campaign, including online training and webinar ads.</li>
            <li>Cost per eval: Meta spend divided by evaluations. It counts every eval sold, not only ones from ads.</li>
            <li>Days are Pacific time. A day appears at 8am Pacific the next morning, once it is complete.</li>
          </ul>
        </details>
      </div>
    </section>
  );
}
