import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import TrainerCalendar from "./TrainerCalendar";
import StickyCta from "../free-masterclass/StickyCta";
import { SectionHead, PressLogos } from "@/components/ProofSections";

// Free live masterclass for dog trainers. Same format as /free-masterclass,
// with a few assets from /trainer-mentorship (three trainer stories, the
// Netflix photo, three of the six core areas). The full mentorship page stays
// separate so this page only asks for the webinar sign-up.

export const metadata: Metadata = {
  title: "How to Grow Your Dog Training Business",
  description:
    "A free live masterclass for dog trainers with Jas Leverette, host of Netflix's Canine Intervention: sharpen your training judgment, your offers and sales, and the systems behind your business.",
  // Funnel page. Keep out of search while in review.
  robots: { index: false, follow: false },
};

const CTA = "Reserve My Free Seat";

const BENEFITS = [
  "Make better training decisions on difficult cases.",
  "Build offers and consultations that clients say yes to.",
  "Set up the lead flow and systems behind a growing business.",
];

// Three of the six core areas from the mentorship page.
const LEARN_ITEMS = [
  {
    title: "Training Skill and Judgment",
    body: "How to assess a dog, set training priorities, and figure out why progress has stalled.",
  },
  {
    title: "Offers and Sales",
    body: "How to price your services, structure an evaluation, and guide owners to the right program.",
  },
  {
    title: "Leads and Systems",
    body: "How leads get captured, booked and followed up so fewer of them slip through the cracks.",
  },
];

// Trimmed from "Built for Trainers Who Already Have Clients".
const FOR_YOU = [
  "You work professionally with dogs and have paying clients.",
  "You want to improve your training judgment and how you coach owners.",
  "You need clearer offers, pricing, consultations or follow-up.",
  "You're preparing to hire, develop staff or delegate more.",
];

// Six of the trainer stories on /trainer-mentorship (wording kept as is).
// ny-k9-demola-outdoor.jpg is a frame from his testimonial video (44.7s), outdoors, facing the camera.
const TRAINERS: { img: string; name: string; who: string; story: string; pos?: string }[] = [
  {
    img: "/images/trainer-masterclass/twahlee.jpg",
    name: "Metro Dog Training",
    who: "Twahlee Rollins · NYC",
    story: "Had never trained a dog in his life. He's been thriving for the last 15 years.",
  },
  {
    img: "/images/trainer-masterclass/ny-k9-demola-outdoor.jpg",
    name: "NY K9 Training",
    who: "Demola · New York",
    story:
      "Went from fitness trainer to owning a 20-acre property in Middletown, New York, with board-and-train capacity for 30 dogs.",
  },
  {
    img: "/images/trainer-masterclass/facility.jpg",
    name: "203K9",
    who: "Steven · Stamford, Connecticut",
    story: "Opened 203K9 in multiple locations and became the top dog training company in Connecticut.",
  },
  {
    img: "/images/trainer-masterclass/hector.jpg",
    name: "Paws & Reflect",
    who: "Hector · Orange County, CA",
    story: "Started out unemployed and living off his life savings.",
    pos: "object-top",
  },
  {
    img: "/images/trainer-masterclass/golden-park.jpg",
    name: "Keep Them Wagging",
    who: "Jeff · Norfolk, Connecticut",
    story: "Was struggling to keep business and to find a training system that actually worked.",
    pos: "object-top",
  },
  {
    img: "/images/trainer-masterclass/field.jpg",
    name: "Kayla",
    who: "Bettendorf, Iowa",
    story: "At 18, built the largest dog training operation in her city.",
  },
];

const FAQ = [
  {
    q: "Is the masterclass free?",
    a: "Yes. It's free and there's no credit card required.",
  },
  {
    q: "Who is it for?",
    a: "Working dog trainers and owners of dog training businesses. If you're just getting started as a trainer, you're welcome too.",
  },
  {
    q: "Where does it happen?",
    a: "Live online. After you register, you'll get the link and a reminder.",
  },
  {
    q: "Will you talk about the mentorship?",
    a: "Yes. At the end, Jas explains how the six-month Cali K9 Trainer & Business Mentorship works for trainers who want to apply. There's no obligation.",
  },
];

function RegisterCta({ light = false }: { light?: boolean }) {
  return (
    <a href="#register" className={`btn btn-lg text-center max-md:w-full ${light ? "btn-white" : "btn-blue"}`}>
      {CTA}
    </a>
  );
}

const HERO_BG = "linear-gradient(135deg, #0A1F3C 0%, #122E85 55%, #1A3FAB 100%)";

export default function TrainerMasterclassPage() {
  return (
    <main>
      {/* ── 1. Hero + registration ── */}
      <section className="relative overflow-hidden pt-[100px] pb-14 max-md:pt-8 max-md:pb-10" style={{ background: HERO_BG }}>
        <div className="max-w-[1140px] mx-auto px-10 max-md:px-6 max-[480px]:px-4 relative z-[1]">
          <div className="mc-hero-grid mc-hero-grid--split">
            <div className="mc-hero-intro max-lg:text-center">
              <span className="inline-flex items-center gap-2 bg-white/[0.12] border border-white/[0.22] text-white font-ui text-[11.5px] font-bold tracking-[1.5px] uppercase px-4 py-2 rounded-full backdrop-blur-md mb-6 max-md:mb-4">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> Free Live Masterclass &middot; For Dog Trainers
              </span>
              <h1 className="font-display text-[clamp(38px,5vw,68px)] text-white leading-[0.95] mb-7 max-md:mb-3">
                HOW TO GROW YOUR DOG TRAINING BUSINESS
              </h1>
              <p className="font-body text-lg lg:text-xl text-white/70 leading-relaxed mb-8 max-lg:mb-0 max-w-[560px] max-lg:mx-auto max-md:hidden">
                The training, sales and systems Jas Leverette used to build Cali K9. Join him live
                and apply them to your own business.
              </p>
              <p className="md:hidden font-body text-[15.5px] text-white/70 leading-snug mx-auto max-w-[360px]">
                The training, sales and systems Jas Leverette used to build Cali K9.
              </p>
            </div>

            <div className="mc-hero-photo">
              <div className="relative rounded-xl overflow-hidden">
                <Image
                  src="/images/funnel/results-jas-dutch-shepherd.jpg"
                  alt="Jas Leverette with a Dutch Shepherd"
                  width={1600}
                  height={900}
                  className="w-full h-auto object-cover"
                  priority
                />
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 bg-white rounded-full pl-3.5 pr-4 py-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.3)]">
                  <span className="font-ui text-[11px] font-bold tracking-[1.5px] uppercase text-ink/60">As seen on</span>
                  <Image src="/images/netflix-wordmark.png" alt="Netflix" width={547} height={153} className="h-[15px] w-auto" />
                </span>
              </div>
            </div>

            <div className="mc-hero-details max-lg:text-center">
              <div className="mb-8">
                <div className="font-display text-2xl lg:text-3xl text-white">JAS LEVERETTE</div>
                <div className="font-body text-[13.5px] lg:text-[15px] text-white/60 mt-1">
                  Founder of Cali K9&reg; &middot; Host &amp; Executive Producer of Netflix&rsquo;s{" "}
                  <em>Canine Intervention</em>
                </div>
              </div>
              <ul className="flex flex-col gap-3 lg:gap-4 mb-8 max-lg:max-w-[440px] max-lg:mx-auto text-left">
                {BENEFITS.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 font-body text-[15px] lg:text-[16.5px] text-white/85">
                    <span className="text-amber-400 font-bold shrink-0">&#10003;</span> {b}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mc-hero-media">
              <div id="register" className="scroll-mt-24">
                <TrainerCalendar />
                <p className="font-ui text-xs tracking-[1.5px] uppercase text-white/40 text-center mt-3">
                  100% Free &middot; No Credit Card Required
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── As seen on ── */}
      <PressLogos />

      {/* ── 2. What you'll learn ── */}
      <section className="py-14 max-md:py-10">
        <div className="max-w-[720px] mx-auto px-6 max-[480px]:px-4">
          <SectionHead
            eyebrow="Three Practical Takeaways"
            title="WHAT YOU'LL LEARN"
            sub="The same three areas Jas works on with the trainers he mentors."
          />
          <div className="flex flex-col gap-5">
            {LEARN_ITEMS.map((item, i) => (
              <div key={item.title} className="flex gap-4 items-start">
                <div className="font-display text-2xl text-blue-500 shrink-0 w-10">0{i + 1}</div>
                <div>
                  <h3 className="font-body text-base font-bold text-ink mb-1">{item.title}</h3>
                  <p className="font-body text-[14px] text-gray-muted leading-relaxed">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="text-center mt-9">
            <RegisterCta />
          </div>
        </div>
      </section>

      {/* ── 3. Trainers Jas has helped ── */}
      <section className="py-14 max-md:py-10 bg-cream">
        <div className="max-w-[1000px] mx-auto px-6 max-[480px]:px-4">
          <SectionHead eyebrow="Trainer Results" title="TRAINERS JAS HAS HELPED" />
          <div className="grid grid-cols-3 gap-5 max-md:grid-cols-2 max-md:gap-3">
            {TRAINERS.map((t) => (
              <figure key={t.name} className="m-0 bg-white border border-border rounded-xl overflow-hidden">
                <div className="relative aspect-[4/5]">
                  <Image src={t.img} alt={`${t.name}, ${t.who}`} fill className={`object-cover ${t.pos ?? "object-center"}`} sizes="(max-width: 768px) 50vw, 320px" />
                </div>
                <figcaption className="p-5 max-md:p-3">
                  <div className="font-ui text-[13px] max-md:text-[12px] font-bold tracking-[1px] uppercase text-ink">{t.name}</div>
                  <div className="font-ui text-[11px] max-md:text-[10px] font-semibold tracking-[0.5px] uppercase text-gray-muted mb-2">{t.who}</div>
                  <p className="font-body text-[14px] max-md:text-[13px] text-ink/75 leading-relaxed max-md:leading-snug">{t.story}</p>
                </figcaption>
              </figure>
            ))}
          </div>
          <p className="font-body text-xs text-gray-muted text-center mt-6">
            Individual results vary and depend on each trainer&rsquo;s skills, effort and market.
          </p>
        </div>
      </section>

      {/* ── 4. Who it's for + Meet Jas ── */}
      <section className="py-14 max-md:py-10">
        <div className="max-w-[1000px] mx-auto px-6 max-[480px]:px-4 grid grid-cols-[minmax(0,320px)_1fr] gap-10 items-center max-md:grid-cols-1">
          <div className="relative rounded-xl overflow-hidden max-md:max-w-[300px] max-md:mx-auto">
            <Image
              src="/images/trainer-masterclass/netflix-jas.jpg"
              alt="Jas Leverette on Netflix's Canine Intervention"
              width={630}
              height={1100}
              className="w-full h-auto"
            />
          </div>
          <div>
            <span className="font-ui text-[14px] font-semibold tracking-[4px] uppercase text-blue-500 block mb-3">
              Meet Your Host
            </span>
            <h2 className="font-display text-[clamp(28px,4vw,42px)] leading-[0.95] text-ink mb-4">
              BUILT FOR TRAINERS WHO ALREADY HAVE CLIENTS
            </h2>
            <p className="font-body text-base text-gray-muted leading-relaxed mb-5">
              Jas started Cali K9 out of the back of a van and built it into a multi-city training
              company featured on Netflix. He has also worked with police K-9 handlers and service dog
              programs. This masterclass is for you if:
            </p>
            <ul className="flex flex-col gap-2.5 mb-7">
              {FOR_YOU.map((item) => (
                <li key={item} className="flex items-start gap-2.5 font-body text-[15px] text-ink/85">
                  <span className="text-green-600 font-bold shrink-0">&#10003;</span> {item}
                </li>
              ))}
            </ul>
            <RegisterCta />
          </div>
        </div>
      </section>

      {/* ── 5. FAQ ── */}
      <section className="py-14 max-md:py-10 bg-cream">
        <div className="max-w-[680px] mx-auto px-6 max-[480px]:px-4">
          <SectionHead title="FREQUENTLY ASKED QUESTIONS" />
          <div className="flex flex-col gap-3">
            {FAQ.map((f) => (
              <details key={f.q} className="bg-white border border-border rounded-lg px-5 py-4 group">
                <summary className="font-body text-[15px] font-bold text-ink cursor-pointer list-none flex justify-between items-center gap-4">
                  {f.q}
                  <span className="text-blue-500 text-xl leading-none group-open:rotate-45 transition-transform" aria-hidden="true">+</span>
                </summary>
                <p className="font-body text-[14.5px] text-gray-muted leading-relaxed mt-3">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── 6. Final CTA ── */}
      <section className="py-16 max-md:py-10 text-center max-md:pb-24" style={{ background: HERO_BG }}>
        <div className="max-w-[680px] mx-auto px-6">
          <span className="font-ui text-[13px] font-semibold tracking-[3px] uppercase text-blue-200 block mb-4">
            Your Seat Is Waiting
          </span>
          <h2 className="font-display text-[clamp(32px,4.5vw,52px)] text-white leading-[0.95] mb-5">
            BUILD THE BUSINESS BEHIND YOUR TRAINING
          </h2>
          <p className="font-body text-base lg:text-lg text-white/70 leading-relaxed mb-7 max-w-[560px] mx-auto">
            Join Jas live and leave with clear next steps for your training, your offers and your
            systems.
          </p>
          <RegisterCta light />
          <p className="font-ui text-xs tracking-[1.5px] uppercase text-white/40 mt-4">
            Free &middot; Live Online &middot; No Credit Card Required
          </p>
          <p className="font-ui text-xs text-white/35 mt-10">
            &copy; 2026 Cali K9&reg; &middot;{" "}
            <Link href="/privacy-policy" className="hover:text-white/60">Privacy Policy</Link>
            {" · "}
            <Link href="/terms-of-service" className="hover:text-white/60">Terms</Link>
          </p>
        </div>
      </section>

      <StickyCta label={CTA} />
    </main>
  );
}
