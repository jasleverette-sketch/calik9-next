"use client";

import { useSyncExternalStore } from "react";
import Script from "next/script";
import { prefillParams, readQuizSession } from "@/components/FormEmbed";

// Masterclass registration: the GHL "Cali K9 Masterclass Live" calendar
// (Saturdays at noon Pacific). Replaced the GHL webinar form on every
// masterclass sign-up spot. Scheduling link:
// https://api.leadconnectorhq.com/widget/bookings/calik9-masterclass-live
export const MASTERCLASS_CALENDAR_ID = "MisJ00CWepUJC1Zqo3im";
// Iframe id from GHL's embed code; form_embed.js sizes the iframe by it.
const IFRAME_ID = `${MASTERCLASS_CALENDAR_ID}_1796425202971`;

const subscribeNoop = () => () => {};

// `card` wraps the calendar in the translucent panel used on the dark hero
// sections; `bare` is just the calendar (for a white modal or panel).
export default function MasterclassCalendar({
  title = "Pick Your Saturday & Reserve Your Seat",
  bare = false,
}: {
  title?: string;
  bare?: boolean;
}) {
  // Prefill name / email / phone when the visitor just took the Free Behavior
  // Assessment in this tab. Client-only so SSR and hydration match.
  const raw = useSyncExternalStore(subscribeNoop, readQuizSession, () => null);
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const src = `https://api.leadconnectorhq.com/widget/booking/${MASTERCLASS_CALENDAR_ID}${prefillParams(raw)}`;

  const calendar = (
    <>
      {mounted ? (
        <iframe
          src={src}
          id={IFRAME_ID}
          title="Reserve your free masterclass seat"
          allow="payment"
          scrolling="no"
          className="w-full border-none block overflow-hidden min-h-[700px]"
        />
      ) : (
        <div className="w-full min-h-[700px]" aria-hidden="true" />
      )}
      <Script src="https://link.msgsndr.com/js/form_embed.js" strategy="afterInteractive" />
    </>
  );

  if (bare) return calendar;

  return (
    <div className="bg-white/[0.07] border border-white/[0.15] rounded-xl p-7 max-md:p-4">
      {title && (
        <div className="font-ui text-base font-bold tracking-[2px] uppercase text-white/85 mb-3 text-center">
          {title}
        </div>
      )}
      <p className="font-body text-base md:text-lg text-white text-center leading-snug mb-2">
        <span className="text-amber-400 font-semibold">Click the Saturday you&rsquo;re available</span> on the
        calendar below, choose the time, then enter your details to register.
      </p>
      <div className="text-center text-amber-400 text-2xl leading-none mb-3 animate-bounce" aria-hidden="true">
        &darr;
      </div>
      <div className="bg-white rounded-lg overflow-hidden">{calendar}</div>
    </div>
  );
}
