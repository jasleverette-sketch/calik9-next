"use client";

import { useSyncExternalStore } from "react";
import Script from "next/script";

// Trainer masterclass registration: a GHL calendar.
// TODO: replace with the trainer masterclass calendar from GoHighLevel. Until
// then this points at the owner masterclass calendar ("Cali K9 Masterclass
// Live"), so do not send traffic here before swapping it.
export const TRAINER_MASTERCLASS_CALENDAR_ID = "MisJ00CWepUJC1Zqo3im";
// Iframe id from GHL's embed code; form_embed.js sizes the iframe by it.
const IFRAME_ID = `${TRAINER_MASTERCLASS_CALENDAR_ID}_1796425202971`;

const subscribeNoop = () => () => {};

export default function TrainerCalendar() {
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const src = `https://api.leadconnectorhq.com/widget/booking/${TRAINER_MASTERCLASS_CALENDAR_ID}`;

  return (
    <div className="bg-white/[0.07] border border-white/[0.15] rounded-xl p-7 max-md:p-4">
      <div className="font-ui text-base font-bold tracking-[2px] uppercase text-white/85 mb-3 text-center">
        Reserve Your Seat
      </div>
      <p className="font-body text-base md:text-lg text-white text-center leading-snug mb-2">
        <span className="text-amber-400 font-semibold">Pick a date on the calendar below</span>, choose
        the time, then enter your details to register.
      </p>
      <div className="text-center text-amber-400 text-2xl leading-none mb-3 animate-bounce" aria-hidden="true">
        &darr;
      </div>
      <div className="bg-white rounded-lg overflow-hidden">
        {mounted ? (
          <iframe
            src={src}
            id={IFRAME_ID}
            title="Reserve your free trainer masterclass seat"
            allow="payment"
            scrolling="no"
            className="w-full border-none block overflow-hidden min-h-[700px]"
          />
        ) : (
          <div className="w-full min-h-[700px]" aria-hidden="true" />
        )}
        <Script src="https://link.msgsndr.com/js/form_embed.js" strategy="afterInteractive" />
      </div>
    </div>
  );
}
