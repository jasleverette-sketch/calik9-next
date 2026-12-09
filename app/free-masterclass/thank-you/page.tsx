import type { Metadata } from "next";
import Script from "next/script";
import Link from "next/link";
import EventDate from "../EventDate";
import { MASTERCLASS_NAME } from "@/lib/masterclass-sessions";
import AssessmentQuiz from "@/app/free-behavior-assessment/AssessmentQuiz";

export const metadata: Metadata = {
  title: "Your Seat Is Reserved",
  description:
    "You're registered for Learn How To Train Your Dog With Jas Leverette, a free live masterclass. Here's what to do before class starts.",
  robots: { index: false, follow: false },
};

const STEPS = [
  {
    num: "1",
    title: "CHECK YOUR EMAIL",
    desc: "Your Zoom link and registration details are on the way, along with your free 50-Step Dog Transformation Roadmap. Not there in a few minutes? Check spam and promotions.",
  },
  {
    num: "2",
    title: "BLOCK OFF THE TIME",
    desc: "Plan for 60 minutes on Zoom. Your confirmation email includes the class details and access link, and the next session time is shown above.",
  },
  {
    num: "3",
    title: "SHOW UP READY",
    desc: "Download your First-Week Training Planner below. Bring something to take notes with and one training goal or question. Your dog does not need to be with you.",
  },
];

export default function MasterclassThankYouPage() {
  return (
    <main>
      {/* Meta Pixel: Lead + CompleteRegistration for a masterclass sign-up.
          The GHL form on /free-masterclass redirects here on submit. Base pixel
          loads in the root layout. */}
      <Script id="meta-pixel-masterclass-reg" strategy="afterInteractive">
        {`(function fireReg(tries){
          if (typeof window.fbq === 'function') { window.fbq('track','Lead'); window.fbq('track','CompleteRegistration'); }
          else if (tries > 0) { setTimeout(function(){ fireReg(tries - 1); }, 300); }
        })(20);`}
      </Script>

      {/* ── Confirmation hero ── */}
      <section
        className="relative overflow-hidden pt-[108px] pb-14 max-md:pt-[96px] max-md:pb-10"
        style={{ background: "linear-gradient(135deg, #0A1F3C 0%, #122E85 55%, #1A3FAB 100%)" }}
      >
        <div className="max-w-[760px] mx-auto px-10 max-md:px-6 max-[480px]:px-4 text-center relative z-[1]">
          {/* Urgent-help bar: first thing under the logo, for owners who can't wait for class. */}
          <div className="flex items-center justify-between gap-5 bg-white/[0.08] border border-amber-400/60 rounded-xl px-6 py-4 mb-10 text-left max-md:flex-col max-md:text-center max-md:gap-3 max-md:mb-8">
            <div>
              <p className="font-display text-[22px] max-md:text-[20px] text-white leading-tight">NEED HELP WITH YOUR DOG ASAP?</p>
              <p className="font-body text-[15px] text-white/75 mt-0.5">Speak to the Cali K9 team about your dog here.</p>
            </div>
            <Link href="/evaluation-with-behavior-specialist" className="btn btn-gold shrink-0 max-md:w-full">
              Book Evaluation
            </Link>
          </div>
          <span className="inline-flex items-center gap-2 bg-green-500/20 border border-green-500/40 text-green-400 font-ui text-[12px] font-bold tracking-[2px] uppercase px-4 py-2 rounded-full mb-6">
            &#10003; Seat Reserved
          </span>
          <h1 className="font-display text-[clamp(40px,5.5vw,64px)] text-white leading-[0.95] mb-5">
            YOU&rsquo;RE IN. <span className="text-[#6A9FFF]">SEE YOU IN CLASS.</span>
          </h1>
          <p className="font-body text-lg text-white/70 leading-relaxed max-w-[560px] mx-auto mb-7">
            Your seat at <strong className="text-white">{MASTERCLASS_NAME}</strong>, Jas&rsquo;s free live masterclass, is confirmed. Your Zoom
            link and the 50-Step Roadmap are on the way to your inbox.
          </p>
          <EventDate center showDuration />
          <a href="#assessment" className="btn btn-gold btn-lg mt-8 inline-block max-md:w-full">
            Get My Personalized Training Videos &darr;
          </a>
        </div>
      </section>

      {/* ── Bonus: behavior assessment → 5-day personalized video plan ──
          AssessmentQuiz mode="registered": contact step pre-filled from the
          GHL form they just submitted; the result page confirms their seat. */}
      <section id="assessment" className="py-14 max-md:py-10 bg-white scroll-mt-4">
        <div className="max-w-[760px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <div className="text-center mb-8 max-md:mb-6">
            <span className="font-ui text-[15px] font-semibold tracking-[4px] uppercase text-blue-500 block mb-3">
              Free Bonus
            </span>
            <h2 className="font-display text-[clamp(30px,4vw,42px)] leading-[0.93] text-ink mb-4">
              WANT TRAINING VIDEOS MADE FOR YOUR DOG?
            </h2>
            <p className="font-body text-base text-gray-muted leading-relaxed max-w-[560px] mx-auto">
              Take the free 2-minute behavior assessment below. You&rsquo;ll see your dog&rsquo;s type
              right away, and we&rsquo;ll send you a training video a day for 5 days, picked for dogs
              like yours, so you show up to class ready.
            </p>
          </div>
          <AssessmentQuiz mode="registered" />
          <p className="font-ui text-[11px] tracking-[1.5px] uppercase text-gray-muted/70 text-center mt-4">
            12 Questions &middot; 2 Minutes &middot; 100% Free
          </p>
        </div>
      </section>

      {/* ── Before class ── */}
      <section className="py-14 max-md:py-10 bg-cream">
        <div className="max-w-[860px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <div className="text-center mb-10">
            <span className="font-ui text-[15px] font-semibold tracking-[4px] uppercase text-blue-500 block mb-3">
              Before Class
            </span>
            <h2 className="font-display text-[clamp(30px,4vw,42px)] leading-[0.93] text-ink">
              THREE THINGS TO DO NOW
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1">
            {STEPS.map((s) => (
              <div key={s.num} className="bg-white border border-black/[0.06] rounded-xl p-6">
                <div className="w-10 h-10 rounded-full bg-blue-500 text-white font-display text-lg flex items-center justify-center mb-4">
                  {s.num}
                </div>
                <h3 className="font-display text-lg text-ink mb-2">{s.title}</h3>
                <p className="font-body text-sm text-gray-muted leading-[1.7]">{s.desc}</p>
              </div>
            ))}
          </div>

          <div className="text-center mt-8">
            <a
              href="/downloads/cali-k9-first-week-training-planner.pdf"
              download
              className="btn btn-blue btn-lg max-md:w-full"
            >
              Download My First-Week Planner
            </a>
            <p className="font-body text-sm text-gray-muted mt-3">A free, printable worksheet to use during class.</p>
          </div>

          <p className="font-body text-sm text-gray-muted text-center mt-8">
            Didn&rsquo;t get your registration email within 15 minutes? Check spam
            first, then reach out through{" "}
            <Link href="/contact-us" className="underline hover:text-ink">
              our contact page
            </Link>{" "}
            and we&rsquo;ll resend it.
          </p>
        </div>
      </section>
    </main>
  );
}
