"use client";

import { useEffect, useRef, useState } from "react";
import { NEXT_STEP_OPTIONS, type EngagementType, type NextStepId } from "@/lib/secondclose/types";
import type { PlanView } from "@/lib/secondclose/page";

// The parts of a plan page that respond to the visitor. `token` is null in the
// staff preview, which records nothing.

type Token = string | null;

let memorySession = "";
function sessionId(): string {
  try {
    const saved = sessionStorage.getItem("ck9-plan-visit");
    if (saved) return saved;
    const fresh = crypto.randomUUID();
    sessionStorage.setItem("ck9-plan-visit", fresh);
    return fresh;
  } catch {
    return (memorySession ||= `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);
  }
}

function track(token: Token, type: EngagementType, value = "") {
  if (!token) return;
  // keepalive lets the request finish when the click also leaves the page.
  fetch("/api/secondclose/engagement", {
    method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, session: sessionId(), type, value }),
  }).catch(() => {});
}

export function PageView({ token }: { token: Token }) {
  useEffect(() => {
    // Waiting a moment skips link-preview bots and instant closes.
    const t = setTimeout(() => track(token, "page_view"), 1500);
    return () => clearTimeout(t);
  }, [token]);
  return null;
}

export function CtaLink({ token, kind, href, className, children }: {
  token: Token; kind: "primary_cta" | "secondary_cta"; href: string; className: string; children: React.ReactNode;
}) {
  // A plain link, so leaving this page is a full load and starts the normal site fresh.
  return <a href={href} className={className} onClick={() => track(token, kind)}>{children}</a>;
}

export function PlanVideo({ token, video }: { token: Token; video: NonNullable<PlanView["video"]> }) {
  return (
    <video className="block aspect-video w-full bg-black object-contain" poster={video.poster} controls playsInline preload="none"
      aria-label={video.title} onPlay={() => track(token, "video_play")}>
      <source src={video.src} type="video/mp4" />
    </video>
  );
}

export function Faqs({ token, faqs }: { token: Token; faqs: PlanView["faqs"] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="divide-y divide-border border-y border-border">
      {faqs.map((f) => {
        const isOpen = open === f.id;
        return (
          <div key={f.id}>
            <h3>
              <button type="button" id={`q-${f.id}`} aria-expanded={isOpen} aria-controls={`a-${f.id}`}
                onClick={() => { setOpen(isOpen ? null : f.id); if (!isOpen) track(token, "faq_open", f.id); }}
                className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-[17px] font-semibold leading-snug text-ink hover:text-blue-500">
                {f.question}
                <span aria-hidden="true" className={`relative h-4 w-4 flex-shrink-0 text-blue-500 transition-transform duration-200 ${isOpen ? "rotate-45" : ""}`}>
                  <span className="absolute left-0 top-[7px] h-[2px] w-4 bg-current" />
                  <span className="absolute left-[7px] top-0 h-4 w-[2px] bg-current" />
                </span>
              </button>
            </h3>
            <div id={`a-${f.id}`} role="region" aria-labelledby={`q-${f.id}`} hidden={!isOpen} className="pb-5 pr-8 text-[17px] text-gray-muted">
              {f.answer}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function NextStepPicker({ token, seller, primaryCta, phone, hasPaymentFaq }: {
  token: Token; seller: string | null; primaryCta: PlanView["primaryCta"]; phone: PlanView["phone"]; hasPaymentFaq: boolean;
}) {
  const [choice, setChoice] = useState<NextStepId | null>(null);
  const [shared, setShared] = useState<"" | "copied" | "failed">("");
  const reply = useRef<HTMLDivElement>(null);
  const textBack = seller ? `reply to the text ${seller} sent you` : "reply to the text we sent you";

  function pick(id: NextStepId) {
    setChoice(id);
    setShared("");
    track(token, "next_step", id);
    requestAnimationFrame(() => reply.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Our training plan from Cali K9", url });
      } catch {
        // Closed the share sheet.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setShared("copied");
    } catch {
      setShared("failed");
    }
  }

  const call = <CtaLink token={token} kind="secondary_cta" href={phone.href} className="btn btn-outline w-full sm:w-auto">Call {phone.display}</CtaLink>;
  const answers: Record<NextStepId, React.ReactNode> = {
    ready: <><p>Great. The next page walks you through getting started.</p>
      <CtaLink token={token} kind="primary_cta" href={primaryCta.href} className="btn btn-blue w-full sm:w-auto">{primaryCta.label}</CtaLink></>,
    talk_to_trainer: <><p>Happy to talk it through. Give us a call, or just {textBack}.</p>{call}</>,
    pricing_question: <><p>Ask us anything. Give us a call, or {textBack}.{hasPaymentFaq ? " The payment question above has a quick answer too." : ""}</p>{call}</>,
    share_with_partner: <><p>Good idea. Anyone with this link can open your plan, so send it only to people you trust.</p>
      <button type="button" onClick={share} className="btn btn-blue w-full sm:w-auto">Share This Page</button>
      {shared === "copied" && <p className="text-[15px] font-semibold text-green-500">Link copied. Paste it into a message.</p>}
      {shared === "failed" && <p className="text-[15px]">Copy the address from the top of your browser to share it.</p>}</>,
    need_time: <p>Take the time you need. This page stays up for a few weeks if you want to come back to it, and you can {textBack} whenever a question comes up.</p>,
  };

  return (
    <div>
      <div className="grid gap-3" role="group" aria-label="What would you like to do next?">
        {NEXT_STEP_OPTIONS.map((o) => {
          const on = choice === o.id;
          return (
            <button key={o.id} type="button" aria-pressed={on} onClick={() => pick(o.id)}
              className={`flex min-h-[56px] cursor-pointer items-center gap-4 rounded-lg border-2 bg-white px-4 py-3 text-left text-[17px] font-semibold transition-colors ${
                on ? "border-blue-500 text-blue-500" : "border-blue-100 text-ink hover:border-blue-400"}`}>
              <span aria-hidden="true" className={`h-5 w-5 flex-shrink-0 rounded-full border-2 ${on ? "border-blue-500 bg-blue-500 shadow-[inset_0_0_0_3px_#fff]" : "border-blue-200"}`} />
              {o.label}
            </button>
          );
        })}
      </div>
      <div ref={reply} aria-live="polite" className="scroll-mb-6">
        {choice && <div className="mt-5 space-y-4 rounded-lg bg-blue-50 p-5 text-[17px] text-ink">{answers[choice]}</div>}
      </div>
    </div>
  );
}
