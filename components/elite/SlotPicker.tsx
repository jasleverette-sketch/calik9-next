"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TIMEZONE, type SessionType } from "@/lib/elite/config";
import type { Slot } from "@/lib/elite/portal";

const keyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE });
const timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, weekday: "short", month: "short", day: "numeric" });
export const fmtDay = (ms: number) => dayFmt.format(ms);
export const fmtTime = (ms: number) => timeFmt.format(ms);
const dayKey = (ms: number) => keyFmt.format(ms).slice(0, 10);
const id = (s: Slot) => `${s.calendarId}:${s.start}`;

function addMonth(m: string, by: number) {
  const d = new Date(`${m}-15T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 7);
}

type Props = {
  token: string;
  type: SessionType;
  max: number;
  /** Dimmed and not clickable, with this message on top. */
  lockedNote?: string;
  /** Offers "pick the next N" for weekly classes. */
  quickPick?: boolean;
  submitLabel: (n: number) => string;
  onSubmit: (slots: Slot[]) => Promise<boolean>;
};

export default function SlotPicker({ token, type, max, lockedNote, quickPick, submitLabel, onSubmit }: Props) {
  const [today] = useState(() => dayKey(Date.now()));
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [loaded, setLoaded] = useState<Record<string, Slot[] | "error">>({});
  const [day, setDay] = useState<string | null>(null);
  const [picked, setPicked] = useState<Slot[]>([]);
  const [busy, setBusy] = useState(false);
  const settled = useRef(false);
  const locked = Boolean(lockedNote);

  const getMonth = useCallback(async (m: string): Promise<Slot[] | "error"> => {
    try {
      const r = await fetch(`/api/elite/${token}?type=${type}&month=${m}`);
      return r.ok ? ((await r.json()) as { slots: Slot[] }).slots : "error";
    } catch {
      return "error";
    }
  }, [token, type]);

  async function fetchMonth(m: string): Promise<Slot[]> {
    const slots = await getMonth(m);
    setLoaded((x) => ({ ...x, [m]: slots }));
    return slots === "error" ? [] : slots;
  }

  useEffect(() => {
    let live = true;
    void getMonth(month).then((slots) => {
      if (!live) return;
      setLoaded((x) => ({ ...x, [month]: slots }));
      // Late in the month there may be nothing left, so open on the next one.
      if (month === thisMonth && !slots.length && !settled.current) setMonth(addMonth(thisMonth, 1));
      settled.current = true;
    });
    return () => { live = false; };
  }, [getMonth, month, thisMonth]);

  const current = loaded[month];
  const byDay = useMemo(() => {
    const out: Record<string, Slot[]> = {};
    if (Array.isArray(current)) for (const s of current) (out[dayKey(s.start)] ??= []).push(s);
    return out;
  }, [current]);

  const first = new Date(`${month}-01T12:00:00Z`);
  const daysInMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  // Weeks that are already over are left out.
  const skip = month === thisMonth ? Math.max(0, Math.floor((Number(today.slice(8)) - 1 + first.getUTCDay()) / 7) * 7 - first.getUTCDay()) : 0;
  const isPicked = (s: Slot) => picked.some((p) => id(p) === id(s));

  function toggle(s: Slot) {
    setPicked((p) => {
      if (p.some((x) => id(x) === id(s))) return p.filter((x) => id(x) !== id(s));
      if (max === 1) return [s];
      if (p.length >= max || p.some((x) => Math.abs(x.start - s.start) < 3600_000)) return p;
      return [...p, s].sort((a, b) => a.start - b.start);
    });
  }

  async function pickNext() {
    setBusy(true);
    const found: Slot[] = [];
    for (let i = 0; i < 4 && found.length < max; i++) {
      const m = addMonth(thisMonth, i);
      const have = loaded[m];
      found.push(...(Array.isArray(have) ? have : await fetchMonth(m)));
    }
    const next = found.slice(0, max);
    setPicked(next);
    if (next[0]) setMonth(dayKey(next[0].start).slice(0, 7));
    setBusy(false);
  }

  async function submit() {
    setBusy(true);
    const ok = await onSubmit(picked);
    if (ok) { setPicked([]); setDay(null); }
    setLoaded({});
    await fetchMonth(month);
    setBusy(false);
  }

  const times = day ? byDay[day] || [] : [];
  const arrow = "w-11 h-11 rounded-full border border-border text-blue-500 text-lg disabled:opacity-25 enabled:hover:bg-blue-50 cursor-pointer disabled:cursor-default";

  return (
    <div className="relative">
      <div className={locked ? "opacity-35 grayscale select-none" : ""} inert={locked}>
        {quickPick && max > 1 && (
          <button type="button" onClick={pickNext} disabled={busy} className="mb-4 w-full rounded-lg border-2 border-dashed border-blue-500/40 bg-blue-50 px-4 py-3 font-ui text-base font-bold text-blue-500 hover:border-blue-500 cursor-pointer disabled:opacity-50">
            Pick the next {max} classes for me
          </button>
        )}
        <div className="flex items-center justify-between mb-3">
          <button type="button" aria-label="Previous month" className={arrow} disabled={month <= thisMonth} onClick={() => { setMonth(addMonth(month, -1)); setDay(null); }}>&#8592;</button>
          <div className="font-display text-[26px] text-ink leading-none" aria-live="polite">
            {first.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}
          </div>
          <button type="button" aria-label="Next month" className={arrow} disabled={month >= addMonth(thisMonth, 5)} onClick={() => { setMonth(addMonth(month, 1)); setDay(null); }}>&#8594;</button>
        </div>
        <div className="grid grid-cols-7 gap-1.5 max-[480px]:gap-1">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d} className="text-center font-ui text-[13px] font-semibold text-gray-muted pb-1">{d}</div>
          ))}
          {!skip && Array.from({ length: first.getUTCDay() }, (_, i) => <div key={`b${i}`} />)}
          {Array.from({ length: daysInMonth - skip }, (_, n) => {
            const i = n + skip;
            const k = `${month}-${String(i + 1).padStart(2, "0")}`;
            const slots = byDay[k] || [];
            const has = slots.length > 0;
            const chosen = slots.some(isPicked);
            return (
              <button
                key={k}
                type="button"
                disabled={!has}
                aria-pressed={chosen}
                aria-label={`${first.toLocaleDateString("en-US", { month: "long", timeZone: "UTC" })} ${i + 1}${has ? `, ${slots.length === 1 ? fmtTime(slots[0].start) : `${slots.length} times`}` : ", no times"}`}
                onClick={() => { if (slots.length === 1) { toggle(slots[0]); setDay(null); } else setDay(k); }}
                className={`h-[58px] max-[480px]:h-[52px] rounded-lg flex flex-col items-center justify-center font-ui leading-tight transition-colors ${
                  chosen ? "bg-blue-500 text-white"
                    : day === k ? "bg-blue-100 text-blue-700"
                    : has ? "bg-blue-50 text-blue-500 hover:bg-blue-100 cursor-pointer"
                    : "text-ink/25"
                }`}
              >
                <span className="text-lg font-bold">{i + 1}</span>
                {has && <span className="text-[11px] font-semibold">{slots.length === 1 ? fmtTime(slots[0].start).replace(":00", "") : `${slots.length} times`}</span>}
              </button>
            );
          })}
        </div>
        <p className="font-body text-sm text-gray-muted mt-3 min-h-[20px]" role="status">
          {current === undefined ? "Loading open times..."
            : current === "error" ? <button type="button" className="underline text-red-700 cursor-pointer" onClick={() => fetchMonth(month)}>Open times didn&rsquo;t load. Try again</button>
            : current.length === 0 ? "No open times this month. Try the next one."
            : "All times are Pacific."}
        </p>
        {times.length > 0 && (
          <div className="mt-3 border-t border-border pt-4">
            <div className="font-ui font-bold text-ink mb-2">{fmtDay(times[0].start)}</div>
            <div className="flex flex-wrap gap-2">
              {times.map((s) => (
                <button key={id(s)} type="button" aria-pressed={isPicked(s)} onClick={() => toggle(s)}
                  className={`rounded-lg border-2 px-4 py-2 font-ui font-bold text-left cursor-pointer ${isPicked(s) ? "border-blue-500 bg-blue-500 text-white" : "border-blue-100 text-blue-500 hover:border-blue-500"}`}>
                  {fmtTime(s.start)}
                  {s.label && <span className="block text-[13px] font-semibold opacity-75">{s.label}</span>}
                </button>
              ))}
            </div>
          </div>
        )}
        {!locked && (
          <div className="mt-5 border-t border-border pt-4">
            {picked.length > 0 && (
              <ul className="flex flex-wrap gap-2 mb-4">
                {picked.map((s) => (
                  <li key={id(s)}>
                    <button type="button" onClick={() => toggle(s)} aria-label={`Remove ${fmtDay(s.start)}`} className="rounded-full bg-cream px-3.5 py-1.5 font-ui text-[15px] font-semibold text-ink cursor-pointer hover:bg-blue-100">
                      {fmtDay(s.start)}, {fmtTime(s.start)} <span aria-hidden="true" className="ml-1 text-gray-muted">&times;</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" disabled={!picked.length || busy} onClick={submit} className="btn btn-blue w-full disabled:opacity-35 disabled:pointer-events-none">
              {busy ? "One moment..." : picked.length ? submitLabel(picked.length) : max > 1 ? `Pick up to ${max} dates` : "Pick a date"}
            </button>
          </div>
        )}
      </div>
      {locked && (
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <div className="bg-ink text-white rounded-xl px-6 py-5 text-center max-w-[320px] shadow-lg">
            <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2.2" className="mx-auto mb-2"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
            <p className="font-ui text-lg font-bold leading-snug">{lockedNote}</p>
          </div>
        </div>
      )}
    </div>
  );
}
