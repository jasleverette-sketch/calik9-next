import type { Metadata } from "next";
import Link from "next/link";
import AskJas from "./AskJas";

export const metadata: Metadata = {
  title: "Ask Jas",
  description:
    "Ask Jas Leverette any dog training question, free. Answers come from Jas's own videos, Cali K9 Academy lessons and Netflix's Canine Intervention, with the clips they came from.",
};

const STATS = [
  { big: "Free", small: "No Sign-Up Needed" },
  { big: "1,300+", small: "Jas Videos & Lessons" },
  { big: "Netflix", small: "Canine Intervention" },
  { big: "15+ Yrs", small: "Professional Experience" },
];

const STEPS = [
  {
    title: "Tell Jas what's happening",
    text: "Describe your dog and the problem the way you'd explain it to a trainer: age, breed, what sets it off, what you've tried.",
  },
  {
    title: "Get Jas's answer",
    text: "Ask Jas searches everything Jas has taught on video, in the Academy and on Canine Intervention, and answers the way Jas coaches owners.",
  },
  {
    title: "Watch where it came from",
    text: "Every answer lists the videos it's built from, so you can watch Jas do it. Bites or serious aggression always get pointed to an in-person evaluation.",
  },
];

export default function AskPage() {
  return (
    <main>
      {/* ── Hero ── */}
      <section
        className="relative overflow-hidden pt-[128px] pb-14 max-md:pt-[100px] max-md:pb-10 text-center"
        style={{ background: "linear-gradient(135deg, #0A1F3C 0%, #122E85 55%, #1A3FAB 100%)" }}
      >
        <div className="max-w-[820px] mx-auto px-6 max-[480px]:px-4">
          <span className="font-ui text-[13px] font-semibold tracking-[3px] uppercase text-[#6A9FFF] block mb-4">
            Cali K9&reg; Training Library
          </span>
          <h1 className="font-display text-[clamp(36px,5vw,58px)] text-white leading-[0.95] mb-4">
            ASK <span className="text-[#F59E0B]">JAS</span> ANYTHING
          </h1>
          <h2 className="font-display text-[clamp(22px,2.6vw,32px)] text-white/90 leading-tight mb-5">
            REAL ANSWERS, <span className="text-[#6A9FFF]">STRAIGHT FROM JAS&apos;S TRAINING.</span>
          </h2>
          <p className="font-body text-lg text-white/70 leading-relaxed max-w-[640px] mx-auto mb-8">
            Tell us what your dog is doing. You get an answer built from Jas Leverette&apos;s own videos, Academy
            lessons and Canine Intervention, with the clips it came from. Free, no sign-up.
          </p>
          <div className="max-w-[760px] mx-auto text-left">
            <AskJas />
          </div>
          <div className="grid grid-cols-4 max-md:grid-cols-2 gap-6 max-w-[720px] mx-auto mt-12">
            {STATS.map((s) => (
              <div key={s.small} className="text-center">
                <div className="font-display text-3xl text-white leading-none">{s.big}</div>
                <div className="font-ui text-[10px] font-semibold tracking-[1.5px] uppercase text-white/50 mt-1">
                  {s.small}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="py-16 max-md:py-10 bg-white">
        <div className="max-w-[1040px] mx-auto px-6 max-[480px]:px-4">
          <div className="text-center mb-10">
            <span className="font-ui text-[14px] font-semibold tracking-[4px] uppercase text-blue-500 block mb-3">
              How Ask Jas Works
            </span>
            <h2 className="font-display text-[clamp(28px,4vw,40px)] leading-[0.95] text-ink">
              JAS&apos;S SYSTEM, ANSWERING YOUR QUESTION
            </h2>
          </div>
          <ol className="grid grid-cols-3 max-md:grid-cols-1 gap-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-xl border border-border p-6">
                <span className="font-display text-4xl text-blue-500 leading-none block mb-2">{i + 1}</span>
                <h3 className="font-display text-2xl text-ink leading-tight mb-2">{s.title}</h3>
                <p className="font-body text-base text-[#4b4f58] leading-relaxed">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Next step ── */}
      <section className="py-16 max-md:py-10 bg-cream text-center">
        <div className="max-w-[680px] mx-auto px-6 max-[480px]:px-4">
          <span className="font-ui text-[14px] font-semibold tracking-[4px] uppercase text-blue-500 block mb-3">
            Want Jas&apos;s Full System?
          </span>
          <h2 className="font-display text-[clamp(28px,4vw,40px)] leading-[0.95] text-ink mb-4">TRAIN WITH CALI K9</h2>
          <p className="font-body text-base text-[#4b4f58] leading-relaxed mb-7">
            Take the free Behavior Assessment for a program matched to your dog, or talk to a behavior specialist
            about what you&apos;re dealing with.
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <Link href="/free-behavior-assessment" className="btn btn-blue btn-lg">
              Take The Free Assessment &rarr;
            </Link>
            <Link href="/evaluation-with-behavior-specialist" className="btn btn-outline btn-lg">
              Book An Evaluation
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
