"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  CHANGE_NOTICE_HOURS, CLIENTS_CAN_CHANGE, HELP_EMAIL, JOIN_OPENS_MINUTES, LOCATIONS, ONLINE_TRAINING_URL, TYPES,
  type LocationId, type SessionType,
} from "@/lib/elite/config";
import type { ActionResult, Booking, PortalState } from "@/lib/elite/portal";
import SlotPicker, { fmtDay, fmtTime } from "./SlotPicker";

const PACKAGE: SessionType[] = ["beginner", "private", "semi", "group", "intermediate"];
const IN_PERSON: SessionType[] = ["private", "semi", "group"];
const MIN = 60_000;

function Card({ children, id }: { children: ReactNode; id?: string }) {
  return <div id={id} className="bg-white rounded-2xl border border-border shadow-sm p-7 max-[480px]:p-4 scroll-mt-6">{children}</div>;
}

function Section({ step, title, intro, children }: { step: string; title: string; intro: string; children: ReactNode }) {
  return (
    <section className="mb-14 max-md:mb-11">
      <h2 className="font-display text-[38px] max-md:text-[32px] leading-none text-ink mb-2"><span className="text-blue-500">{step}</span> {title}</h2>
      <p className="font-body text-[17px] text-[#4b4f58] mb-5 max-w-[620px]">{intro}</p>
      {children}
    </section>
  );
}

function HelpEmail({ children = HELP_EMAIL, className = "underline text-blue-500" }: { children?: ReactNode; className?: string }) {
  return <a href={`mailto:${HELP_EMAIL}`} className={className}>{children}</a>;
}

function ChangeNote({ className = "" }: { className?: string }) {
  return (
    <p className={`font-body text-[16px] text-ink bg-blue-50 rounded-lg px-4 py-3 ${className}`}>
      Need to cancel or reschedule? Email <HelpEmail className="underline text-blue-500 font-semibold" />. In-person sessions need at least {CHANGE_NOTICE_HOURS} hours notice.
    </p>
  );
}

/** One mark per package session: solid when finished, outlined when booked. */
function Tracker({ state }: { state: PortalState }) {
  const done = PACKAGE.reduce((n, t) => n + Math.min(state.counts[t].done, state.counts[t].total), 0);
  return (
    <div>
      <p className="font-ui text-lg font-bold mb-3">{done} of 24 sessions complete</p>
      <div className="flex flex-wrap gap-x-6 gap-y-4">
        {PACKAGE.map((t) => {
          const c = state.counts[t];
          return (
            <div key={t}>
              <div className="flex gap-1 mb-1.5" aria-hidden="true">
                {Array.from({ length: c.total }, (_, i) => (
                  <span key={i} className={`block w-[18px] h-[26px] rounded-[4px] border-2 ${i < c.done ? "bg-amber-400 border-amber-400" : i < c.done + c.upcoming ? "border-amber-400" : "border-white/20"}`} />
                ))}
              </div>
              <div className="font-ui text-[15px] text-white/75">{TYPES[t].name} <span className="text-white font-bold">{c.done}/{c.total}</span></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SaveCard() {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      window.prompt("Copy your link:", window.location.href);
    }
  }
  return (
    <div className="bg-amber-400 text-[#2b1d05] rounded-2xl p-6 max-[480px]:p-5 mb-12 flex items-center justify-between gap-6 max-md:flex-col max-md:items-start">
      <div>
        <h2 className="font-display text-[28px] leading-none mb-1.5">SAVE THIS PAGE</h2>
        <p className="font-body text-[16px] max-w-[540px]">
          Book and join every session here. On a phone, tap Share, then Add to Home Screen. On a computer, bookmark it.
          This link is only for you, so please don&rsquo;t share it.
        </p>
      </div>
      <button type="button" onClick={copy} className="shrink-0 rounded bg-[#2b1d05] text-white font-ui font-bold text-base px-6 py-3.5 cursor-pointer hover:bg-black">
        {copied ? "Link copied" : "Copy my link"}
      </button>
    </div>
  );
}

const DEMOS = [["demo-new", "Just bought"], ["demo-class", "Zoom starting"], ["demo-unlocked", "In-person open"], ["demo-groups", "Groups open"]];

/** Shown only on the public sample pages. */
function DemoBar({ token }: { token: string }) {
  if (!DEMOS.some(([t]) => t === token)) return null;
  return (
    <div className="bg-blue-500 text-white">
      <div className="max-w-[940px] mx-auto px-6 max-[480px]:px-4 py-3 flex items-center justify-between gap-x-6 gap-y-2 flex-wrap">
        <p className="font-ui text-[16px] font-bold">Sample client. Nothing here books a real session.</p>
        <nav aria-label="Sample stages" className="flex flex-wrap gap-1.5">
          {DEMOS.map(([t, label]) => (
            <a key={t} href={`/my-elite/${t}`} aria-current={t === token ? "page" : undefined} className={`font-ui text-[15px] font-bold rounded px-2.5 py-1.5 ${t === token ? "bg-white text-blue-500" : "hover:bg-white/15"}`}>{label}</a>
          ))}
        </nav>
      </div>
    </div>
  );
}

export default function Portal({ token, initial }: { token: string; initial: PortalState }) {
  const [state, setState] = useState(initial);
  const [notice, setNotice] = useState<{ text: string; bad?: boolean } | null>(null);
  const [tab, setTab] = useState<SessionType>("private");
  const [open, setOpen] = useState<{ id: string; mode: "move" | "cancel" } | null>(null);
  const [sending, setSending] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch(`/api/elite/${token}`);
      if (r.ok) setState(await r.json());
    } catch { /* keep what's on screen */ }
  }, [token]);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 30_000);
    // The page is left open or reopened from the home screen, so catch up on return.
    const seen = () => { if (document.visibilityState === "visible") { tick(); void refresh(); } };
    document.addEventListener("visibilitychange", seen);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", seen); };
  }, [refresh]);

  useEffect(() => {
    if (!notice || notice.bad) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const send = useCallback(async (body: object, success: string): Promise<ActionResult | null> => {
    setSending(true);
    setNotice(null);
    try {
      const r = await fetch(`/api/elite/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = (await r.json()) as ActionResult;
      if (json.state) setState(json.state);
      if (!r.ok || json.error) {
        setNotice({ text: json.error || "Something went wrong. Please try again.", bad: true });
        return r.ok ? json : null;
      }
      if (success) setNotice({ text: success });
      return json;
    } catch {
      setNotice({ text: "We couldn't reach the server. Check your connection, then refresh to see if it went through.", bad: true });
      return null;
    } finally {
      setSending(false);
    }
  }, [token]);

  const book = (type: SessionType) => async (slots: object[]) =>
    Boolean(await send({ action: "book", type, slots }, slots.length > 1 ? `You're booked for ${slots.length} sessions.` : `Your ${TYPES[type].name} is booked.`));

  async function join(b: Booking) {
    const r = await send({ action: "join", id: b.id }, "You're checked in. Opening Zoom...");
    if (r?.url) window.location.assign(r.url);
  }

  const upcoming = state.bookings.filter((b) => b.state === "upcoming" || (now !== null && b.state === "done" && TYPES[b.type].video && b.end > now));
  const missed = state.bookings.filter((b) => b.state === "missed");
  const next = upcoming[0];
  const canJoin = (b: Booking) => now !== null && TYPES[b.type].video && now >= b.start - JOIN_OPENS_MINUTES * MIN && now <= b.end;
  const b4 = state.counts.beginner;
  const zoomNote = `First attend all 4 beginner Zooms. You've done ${Math.min(b4.done, 4)} of 4.`;
  const sessionsDone = (["private", "semi"] as const).reduce((n, t) => n + Math.min(state.counts[t].done, state.counts[t].total), 0);
  const lockNote = (type: SessionType) => {
    const { needs } = TYPES[type];
    if (needs === "sessions" && !state.groupsUnlocked) {
      return state.unlocked ? `First finish your 2 private and 6 semi-private sessions. You've done ${sessionsDone} of 8.` : zoomNote;
    }
    return needs === "zooms" && !state.unlocked ? zoomNote : undefined;
  };

  const JoinButton = ({ b }: { b: Booking }) => (
    <button type="button" disabled={sending} onClick={() => join(b)} className="btn btn-gold disabled:opacity-50">Join class</button>
  );

  /** What's booked for a type, then a calendar for whatever is left. */
  const booker = (type: SessionType, heading?: string) => {
    const c = state.counts[type];
    const mine = upcoming.filter((b) => b.type === type);
    return (
      <div key={type}>
        {heading && <h3 className="font-display text-[27px] leading-none text-ink mb-3">{heading}</h3>}
        {mine.length > 0 && (
          <ul className="mb-4">
            {mine.map((b) => (
              <li key={b.id} className="flex items-center gap-2 font-ui text-[17px] font-semibold text-ink py-1">
                <span aria-hidden="true" className="text-green-500">&#10003;</span> {fmtDay(b.start)}, {fmtTime(b.start)}{b.label && <span className="text-gray-muted">({b.label})</span>}
              </li>
            ))}
          </ul>
        )}
        {mine.length > 0 && <ChangeNote className="mb-5" />}
        {c.left === 0 ? (
          <p className="font-body text-[16px] text-[#4b4f58]">{mine.length ? "You're all set." : "Complete. Nice work."}</p>
        ) : (
          <SlotPicker
            key={`${type}-${state.location}`}
            token={token}
            type={type}
            max={c.left}
            quickPick={type === "beginner" || type === "intermediate"}
            lockedNote={lockNote(type)}
            submitLabel={(n) => (n > 1 ? `Book these ${n} sessions` : `Book ${TYPES[type].name}`)}
            onSubmit={book(type)}
          />
        )}
      </div>
    );
  };

  return (
    <div className="bg-cream min-h-screen">
      <DemoBar token={token} />
      <header className="bg-ink text-white">
        <div className="max-w-[940px] mx-auto px-6 max-[480px]:px-4 pt-7 pb-12">
          <span className="inline-block bg-white rounded px-3 py-2 mb-9"><Image src="/images/logo.webp" alt="Cali K9" width={350} height={54} className="h-6 w-auto" priority /></span>
          <h1 className="font-display text-[clamp(44px,8vw,78px)] leading-[0.92] mb-4">
            {state.firstName ? `${state.firstName.toUpperCase()}, ` : ""}LET&rsquo;S TRAIN YOUR DOG.
          </h1>
          <p className="font-body text-lg text-white/75 max-w-[560px] mb-9">This is your Elite home base: 24 sessions, all booked in one place.</p>
          <Tracker state={state} />
        </div>
      </header>

      <div className="max-w-[940px] mx-auto px-6 max-[480px]:px-4 py-10">
        <SaveCard />

        {(next || missed.length > 0) && (
          <section className="mb-14">
            <h2 className="font-display text-[38px] max-md:text-[32px] leading-none text-ink mb-5">YOUR SCHEDULE</h2>
            <Card>
              <ul className="divide-y divide-border">
                {upcoming.map((b) => {
                  const mode = open?.id === b.id ? open.mode : null;
                  const toggle = (m: "move" | "cancel") => setOpen(mode === m ? null : { id: b.id, mode: m });
                  return (
                    <li key={b.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-4 max-md:flex-col max-md:items-start max-md:gap-3">
                        <div>
                          <div className="font-ui text-[20px] font-bold text-ink leading-tight">{fmtDay(b.start)}, {fmtTime(b.start)} PT</div>
                          <div className="font-body text-[16px] text-[#4b4f58]">
                            {TYPES[b.type].name}{b.label && `, ${b.label}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          {canJoin(b) && <JoinButton b={b} />}
                          {b.canChange && (
                            <>
                              <button type="button" aria-expanded={mode === "move"} onClick={() => toggle("move")} className="font-ui font-bold text-base text-blue-500 underline underline-offset-4 py-2 cursor-pointer">Reschedule</button>
                              <button type="button" aria-expanded={mode === "cancel"} onClick={() => toggle("cancel")} className="font-ui font-bold text-base text-red-700 underline underline-offset-4 py-2 cursor-pointer">Cancel</button>
                            </>
                          )}
                          {CLIENTS_CAN_CHANGE && !b.canChange && TYPES[b.type].inPerson && (
                            <span className="font-body text-[15px] text-gray-muted">Less than {CHANGE_NOTICE_HOURS} hours away. To change it, email <HelpEmail /></span>
                          )}
                        </div>
                      </div>
                      {mode === "cancel" && (
                        <div className="mt-3 bg-cream rounded-lg p-4 flex items-center justify-between gap-4 max-md:flex-col max-md:items-start">
                          <p className="font-body text-[16px] text-ink">Cancel this session? You can book another time afterward.</p>
                          <div className="flex gap-3">
                            <button type="button" disabled={sending} onClick={async () => { if (await send({ action: "cancel", id: b.id }, "Session canceled.")) setOpen(null); }} className="rounded bg-red-700 text-white font-ui font-bold px-4 py-2.5 cursor-pointer disabled:opacity-50">Yes, cancel it</button>
                            <button type="button" onClick={() => setOpen(null)} className="rounded border border-ink/20 font-ui font-bold px-4 py-2.5 cursor-pointer">Keep it</button>
                          </div>
                        </div>
                      )}
                      {mode === "move" && (
                        <div className="mt-4 border-t border-border pt-5">
                          <SlotPicker token={token} type={b.type} max={1} submitLabel={() => "Move to this time"}
                            onSubmit={async ([slot]) => {
                              const r = await send({ action: "move", id: b.id, slot }, `Moved to ${fmtDay(slot.start)}, ${fmtTime(slot.start)}.`);
                              if (r) setOpen(null);
                              return Boolean(r);
                            }} />
                        </div>
                      )}
                    </li>
                  );
                })}
                {missed.map((b) => (
                  <li key={b.id} className="py-4 first:pt-0 last:pb-0 font-body text-[16px] text-[#4b4f58]">
                    <strong className="text-ink">{TYPES[b.type].name}, {fmtDay(b.start)}: not marked as attended.</strong> Pick a new date below. Were you there? <HelpEmail>Let us know</HelpEmail> and we&rsquo;ll fix it.
                  </li>
                ))}
              </ul>
              {upcoming.length > 0 && <ChangeNote className="mt-5" />}
              <p className="font-body text-[15px] text-gray-muted mt-4">
                The Join button appears here {JOIN_OPENS_MINUTES} minutes before each Zoom. Always join from this page, because that&rsquo;s how your attendance is counted.
              </p>
            </Card>
          </section>
        )}

        <Section step="1." title="KICKSTART CALL" intro="Start here. This Saturday Zoom shows you how the program works and what to expect.">
          <Card>{booker("kickstart")}</Card>
        </Section>

        <Section step="2." title="BEGINNER ZOOMS" intro="4 live classes with a Cali K9 trainer. Finish all 4 to open your in-person training.">
          <Card>{booker("beginner")}</Card>
        </Section>

        <Section step="3." title="IN-PERSON TRAINING" intro="Start with your 2 private and 6 semi-private sessions. Once those are done, your 8 group classes open.">
          <Card>
            <fieldset className="mb-6">
              <legend className="font-ui text-lg font-bold text-ink mb-2.5">{state.location ? "Your training location" : "Where will you train?"}</legend>
              <div className="grid grid-cols-3 max-md:grid-cols-1 gap-3">
                {(Object.keys(LOCATIONS) as LocationId[]).map((l) => {
                  const on = state.location === l;
                  return (
                    <button key={l} type="button" aria-pressed={on} disabled={sending || (!on && !state.canChangeLocation)}
                      onClick={() => { if (!on) void send({ action: "location", location: l }, `${LOCATIONS[l].name} it is.`); }}
                      className={`rounded-xl border-2 px-4 py-3.5 text-left cursor-pointer disabled:cursor-default ${on ? "border-blue-500 bg-blue-500 text-white" : "border-blue-100 text-ink enabled:hover:border-blue-500 disabled:opacity-50"}`}>
                      <span className="block font-display text-[26px] max-[480px]:text-[22px] leading-none">{LOCATIONS[l].name}</span>
                      <span className="font-body text-[15px] opacity-75">{LOCATIONS[l].area}</span>
                    </button>
                  );
                })}
              </div>
              {!state.canChangeLocation && <p className="font-body text-[15px] text-gray-muted mt-2">You have upcoming sessions here. To switch, email <HelpEmail />.</p>}
            </fieldset>
            {state.location ? (
              <>
                <div className="flex gap-2 mb-6 border-b border-border overflow-x-auto" role="group" aria-label="Session type">
                  {IN_PERSON.map((t) => (
                    <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}
                      className={`font-ui font-bold text-[17px] max-[480px]:text-[15px] whitespace-nowrap px-3 max-[480px]:px-2 pb-3 pt-1 border-b-[3px] cursor-pointer ${tab === t ? "border-blue-500 text-blue-500" : "border-transparent text-gray-muted hover:text-ink"}`}>
                      {{ private: "Private", semi: "Semi-private", group: "Group" }[t as "private" | "semi" | "group"]} ({state.counts[t].left}<span className="max-[480px]:hidden"> left</span>)
                    </button>
                  ))}
                </div>
                {booker(tab)}
              </>
            ) : (
              <p className="font-body text-[16px] text-[#4b4f58]">Choose a location to see its calendar.</p>
            )}
          </Card>
        </Section>

        <Section step="4." title="INTERMEDIATE ZOOMS" intro="4 classes that build on the basics with harder skills. These open once your beginner Zooms are done.">
          <Card>{booker("intermediate")}</Card>
        </Section>

        <section className="bg-blue-700 text-white rounded-2xl p-7 max-[480px]:p-5 mb-10">
          <h2 className="font-display text-[34px] leading-none mb-2">YOUR ONLINE TRAINING</h2>
          <p className="font-body text-[17px] text-white/80 max-w-[600px]">
            Elite includes full access to our online training modules, so you can practice between sessions.
            {!ONLINE_TRAINING_URL && " Your login arrives by email."}
          </p>
          {ONLINE_TRAINING_URL && <a href={ONLINE_TRAINING_URL} className="btn btn-white mt-5">Open my modules</a>}
        </section>

        <p className="font-body text-[16px] text-[#4b4f58] text-center pb-16">
          Questions about scheduling? Email <HelpEmail />. See our <Link href="/company-policies" className="underline text-blue-500">scheduling policies</Link>.
        </p>
      </div>

      <div aria-live="polite" className="fixed bottom-5 inset-x-4 z-50 flex justify-center pointer-events-none">
        {notice && (
          <div className={`pointer-events-auto rounded-xl px-5 py-3.5 shadow-lg font-ui text-[17px] font-bold text-white flex items-center gap-4 ${notice.bad ? "bg-red-700" : "bg-[#047857]"}`}>
            {notice.text}
            <button type="button" aria-label="Dismiss" onClick={() => setNotice(null)} className="text-xl leading-none cursor-pointer">&times;</button>
          </div>
        )}
      </div>
    </div>
  );
}
