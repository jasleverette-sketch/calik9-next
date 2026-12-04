import type { Metadata } from "next";
import Image from "next/image";
import Carousel from "@/components/Carousel";
import RegisterModal from "./RegisterModal";
import { CELEBS } from "@/components/CelebGrid";

export const metadata: Metadata = {
  title: "Your Dream Dog Is Possible: Free Live Training Class",
  description:
    "Free live class with Jas Leverette, host of Netflix's Canine Intervention: how to create an obedient, confident, well-behaved off-leash dog you can take anywhere. Saturdays 12PM PST.",
  // Draft ad-campaign registration lander. Keep out of search while in review.
  robots: { index: false, follow: false },
};

const LEARN = [
  {
    icon: "🔍",
    title: "FIGURE OUT EXACTLY HOW TO FIX YOUR DOG'S BEHAVIOR",
    desc: "Stop guessing. Learn how to pinpoint what's actually driving your dog's behavior and what to do about it.",
  },
  {
    icon: "🏛️",
    title: "THE 5 PILLARS OF THE CALI K9 TRAINING SYSTEM",
    desc: "The framework behind 10,000+ transformed dogs: Obedience, Socialization, Agility, Behavior Modification, and Problem Solving.",
  },
  {
    icon: "🧠",
    title: "THE 16 DIMENSIONS OF A DOG'S TEMPERAMENT",
    desc: "Understand your dog's temperament profile so you're training the dog in front of you, not a generic one.",
  },
  {
    icon: "🎯",
    title: "THE 3 OBJECTIVES OF THE CALI K9 SYSTEM",
    desc: "The three goals every training session is built around, and how they add up to a reliable dog.",
  },
  {
    icon: "⚡",
    title: "THE CALI K9 DOPAMINE STATE REWARD SYSTEM",
    desc: "How to use your dog's reward drive to lock in the behaviors you want, faster than punishment ever could.",
  },
  {
    icon: "🛡️",
    title: "HOW TO REINFORCE AND BLOCK BEHAVIOR",
    desc: "So you have a predictable dog that is not a liability, at home, on the leash, and off it.",
  },
];

const TESTIMONIALS = [
  {
    initials: "MT",
    name: "Marcus T.",
    meta: "Zeus · German Shepherd · Aggression",
    quote:
      "“Before Cali K9, Zeus was lunging at every dog on the street. After board and train, he walks by my side like a completely different dog.”",
    result: "Now walks calmly past other dogs",
  },
  {
    initials: "JL",
    name: "Jennifer L.",
    meta: "Luna · Pit Bull Rescue · Fear Aggression",
    quote:
      "“We were considering rehoming our rescue. Two weeks in board and train and she came back calm, focused, and loving. I’m emotional typing this.”",
    result: "Calm, focused & thriving",
  },
  {
    initials: "PK",
    name: "Priya K.",
    meta: "Mochi · Shiba Inu · Reactivity",
    quote:
      "“I tried three trainers before Jas. The online course alone solved problems others couldn’t fix in person. The 5-Pillar system just makes sense.”",
    result: "Reactivity eliminated. Fixed what 3 trainers couldn’t",
  },
];

// Alternate Jas-with-a-man / Jas-with-a-woman as far as the roster allows
// (only two women in the set), then the remaining men and organizations.
const CELEB_ORDER = [
  "STEPHEN CURRY",
  "DEMI MOORE",
  "KEVIN HART",
  "COI LERAY",
  "KENDRICK LAMAR",
  "DR. PHIL",
  "JASON DERULO",
  "SAN JOSE POLICE",
  "TURKS & CAICOS MILITARY",
];
const ORDERED_CELEBS = CELEB_ORDER.map((n) => CELEBS.find((c) => c.name === n)).filter(
  (c): c is (typeof CELEBS)[number] => Boolean(c),
);

const MEDIA_LOGOS = [
  { src: "/images/media-logos/netflix.webp", alt: "Netflix" },
  { src: "/images/media-logos/nbc.webp", alt: "NBC" },
  { src: "/images/media-logos/abc.webp", alt: "ABC" },
  { src: "/images/media-logos/ellen-show.webp", alt: "The Ellen Show" },
  { src: "/images/media-logos/dr-phil.webp", alt: "Dr. Phil" },
  { src: "/images/media-logos/people-magazine.webp", alt: "People Magazine" },
];

function Stars() {
  return (
    <div className="flex justify-center gap-[3px] mb-3" role="img" aria-label="5 out of 5 stars">
      {[...Array(5)].map((_, i) => (
        <span key={i} className="text-[#F59E0B] text-base leading-none">
          &#9733;
        </span>
      ))}
    </div>
  );
}

export default function RegisterNowPage() {
  return (
    <main>
      {/* ── Hero ── */}
      <section
        className="relative overflow-hidden pt-[108px] pb-14 max-md:pt-[96px] max-md:pb-10"
        style={{ background: "linear-gradient(135deg, #0A1F3C 0%, #122E85 55%, #1A3FAB 100%)" }}
      >
        <div className="max-w-[860px] mx-auto px-10 max-md:px-6 max-[480px]:px-4 text-center relative z-[1]">
          <span className="inline-flex items-center gap-2 bg-green-500/20 border border-green-500/40 text-green-400 font-ui text-[12px] font-bold tracking-[2px] uppercase px-4 py-2 rounded-full mb-6">
            Cali K9 Presents &middot; Free Live Training Class
          </span>

          <h1 className="font-display text-[clamp(44px,6.5vw,80px)] text-white leading-[0.93] mb-5">
            YOUR <span className="text-[#6A9FFF]">DREAM DOG</span> IS POSSIBLE!
          </h1>

          <p className="font-display text-[clamp(22px,2.6vw,30px)] text-white/90 leading-tight mb-5 max-w-[680px] mx-auto">
            HOW TO CREATE AN OBEDIENT, CONFIDENT AND WELL-BEHAVED OFF-LEASH DOG
            YOU CAN TAKE ANYWHERE
          </p>

          <p className="font-body text-lg text-white/70 leading-relaxed mb-7 max-w-[560px] mx-auto">
            Even if your dog is <span className="text-red-400 font-semibold">reactive or aggressive</span> today.
            Taught live by Jas Leverette, celebrity trainer and host of
            Netflix&rsquo;s <em>Canine Intervention</em>.
          </p>

          {/* Host row */}
          <div className="flex items-center justify-center gap-4 mb-7">
            <Image
              src="/images/jas-headshot.jpg"
              alt="Jas Leverette"
              width={120}
              height={120}
              className="w-16 h-16 rounded-full object-cover border-2 border-white/30"
            />
            <div className="text-left">
              <div className="font-ui text-sm font-bold tracking-[1px] uppercase text-white">
                Hosted Live by Jas Leverette
              </div>
              <div className="font-ui text-xs tracking-[1px] uppercase text-white/50">
                Founder of Cali K9&reg; &middot; 10,000+ Dogs Trained
              </div>
            </div>
          </div>

          {/* When */}
          <div className="inline-flex items-center gap-3 bg-white/[0.08] border border-white/[0.18] rounded-xl px-6 py-3.5 mb-8">
            <span className="text-2xl">🗓️</span>
            <span className="font-ui text-base font-bold tracking-[1px] uppercase text-white">
              Saturday &middot; 12PM PST / 3PM EST
            </span>
          </div>

          <RegisterModal />
        </div>
      </section>

      {/* ── What you'll learn ── */}
      <section className="py-16 max-md:py-10 bg-cream">
        <div className="max-w-[860px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <div className="text-center mb-10">
            <span className="font-ui text-[15px] font-semibold tracking-[4px] uppercase text-blue-500 block mb-3">
              In This Free Class
            </span>
            <h2 className="font-display text-[clamp(32px,4vw,44px)] leading-[0.93] text-ink">
              WHAT WILL YOU LEARN?
            </h2>
          </div>

          <div className="space-y-4">
            {LEARN.map((item) => (
              <div
                key={item.title}
                className="flex gap-5 items-start bg-white border border-black/[0.06] rounded-xl p-6 max-[480px]:p-5"
              >
                <span className="text-3xl shrink-0">{item.icon}</span>
                <div>
                  <h3 className="font-display text-xl text-ink mb-1.5">{item.title}</h3>
                  <p className="font-body text-[15px] text-gray-muted leading-[1.7]">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <p className="font-body text-base text-gray-muted text-center mt-8 italic">
            Not sure if this is for you? Come along. You&rsquo;ll find out in
            the first 7 minutes.
          </p>
        </div>
      </section>

      {/* ── As seen on ── */}
      <section className="bg-ink py-12">
        <div className="max-w-[1140px] mx-auto px-10 max-md:px-6 max-[480px]:px-4 text-center">
          <p className="font-ui text-[13px] font-semibold tracking-[3px] uppercase text-white/50 mb-8">
            As Seen On
          </p>
          <div className="flex items-center justify-center gap-x-12 gap-y-6 flex-wrap">
            {MEDIA_LOGOS.map((logo) => (
              <Image
                key={logo.alt}
                src={logo.src}
                alt={logo.alt}
                width={128}
                height={64}
                className="h-12 max-md:h-9 w-auto opacity-80"
              />
            ))}
          </div>
        </div>
      </section>

      {/* ── Client reviews carousel ── */}
      <section className="py-14 max-md:py-10 bg-white">
        <div className="max-w-[1140px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <div className="text-center mb-8">
            <span className="font-ui text-[15px] font-semibold tracking-[4px] uppercase text-blue-500 block mb-3">
              Real Transformations
            </span>
            <h2 className="font-display text-[clamp(32px,4vw,44px)] leading-[0.93] text-ink">
              THEIR DOGS WERE REACTIVE TOO
            </h2>
          </div>

          <Carousel
            ariaLabel="Client reviews"
            desktopPerView={3}
            slides={TESTIMONIALS.map((t) => (
              <div
                key={t.initials}
                className="bg-cream border border-black/[0.05] rounded-xl p-8 max-[480px]:p-6 text-center h-full"
              >
                <Stars />
                <p className="font-body text-base text-ink/80 italic leading-relaxed mb-5">
                  {t.quote}
                </p>
                <div className="flex items-center justify-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-500 flex items-center justify-center font-display text-sm shrink-0">
                    {t.initials}
                  </div>
                  <div className="text-left">
                    <cite className="font-ui text-sm font-bold not-italic block text-ink">
                      {t.name}
                    </cite>
                    <span className="font-ui text-xs text-gray-muted">{t.meta}</span>
                  </div>
                </div>
                <div className="font-ui text-xs font-bold tracking-[1px] uppercase text-green-500 bg-green-500/10 rounded-sm px-3 py-1.5 inline-block">
                  &#10003; {t.result}
                </div>
              </div>
            ))}
          />
        </div>
      </section>

      {/* ── Celebrity carousel ── */}
      <section className="py-14 max-md:py-10 bg-cream">
        <div className="max-w-[1140px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <div className="text-center mb-8">
            <span className="font-ui text-[15px] font-semibold tracking-[4px] uppercase text-blue-500 block mb-3">
              Trusted By The Best
            </span>
            <h2 className="font-display text-[clamp(32px,4vw,44px)] leading-[0.93] text-ink max-w-[800px] mx-auto">
              THE TRAINER CELEBRITIES &amp; LAW ENFORCEMENT RELY ON
            </h2>
          </div>

          <Carousel
            ariaLabel="Celebrity testimonials"
            desktopPerView={3}
            desktopRows={2}
            slides={ORDERED_CELEBS.map((celeb) => (
              <article
                key={celeb.name}
                className="relative rounded-xl overflow-hidden aspect-square max-w-[440px] mx-auto"
                aria-label={`${celeb.name} testimonial`}
              >
                <Image
                  src={celeb.image}
                  alt={celeb.name}
                  fill
                  className="object-cover"
                  style={{ objectPosition: celeb.objectPosition || "center top" }}
                  sizes="(max-width: 540px) 90vw, 370px"
                />
                <div
                  className="absolute inset-0 flex flex-col justify-end text-center p-[22px_20px]"
                  style={{
                    background:
                      "linear-gradient(to top, rgba(5,10,30,0.96) 0%, rgba(5,10,30,0.75) 35%, rgba(5,10,30,0.15) 65%, transparent 100%)",
                  }}
                >
                  <div className="flex justify-center gap-0.5 mb-2" role="img" aria-label="5 out of 5 stars">
                    {[...Array(5)].map((_, i) => (
                      <span key={i} className="text-[#F59E0B] text-xs leading-none">
                        &#9733;
                      </span>
                    ))}
                  </div>
                  <p className="font-body text-[13px] italic font-light text-white/85 leading-normal mb-3.5">
                    {celeb.quote}
                  </p>
                  <div className="font-display text-xl text-white leading-none tracking-[0.5px] mb-1">
                    {celeb.name}
                  </div>
                  <div className="font-ui text-[13px] font-bold tracking-[2px] uppercase text-white/50">
                    {celeb.meta}
                  </div>
                </div>
              </article>
            ))}
          />
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section
        className="py-16 max-md:py-10 text-center"
        style={{ background: "linear-gradient(135deg, #0A1F3C 0%, #122E85 55%, #1A3FAB 100%)" }}
      >
        <div className="max-w-[640px] mx-auto px-6">
          <h2 className="font-display text-[clamp(34px,4.5vw,48px)] leading-[0.93] text-white mb-4">
            YOUR DOG CAN CHANGE. IT STARTS SATURDAY.
          </h2>
          <p className="font-body text-base text-white/70 leading-relaxed mb-8">
            One free class. 15 minutes a day. The same method behind 10,000+
            transformed dogs, live with Jas Leverette.
          </p>
          <RegisterModal />
        </div>
      </section>
    </main>
  );
}
