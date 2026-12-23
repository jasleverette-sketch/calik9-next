import type { Metadata } from "next";
import Image from "next/image";
import ServiceHero from "@/components/ServiceHero";
import StarsRow from "@/components/StarsRow";
import PackageHeading from "@/components/PackageHeading";
import PackageList from "@/components/PackageList";
import PriceBlock from "@/components/PriceBlock";
import CelebMiniGrid from "@/components/CelebMiniGrid";
import CelebGrid from "@/components/CelebGrid";
import MeetJas from "@/components/MeetJas";
import { BeforeAfterVideos, GoogleReviewCard, SectionHead } from "@/components/ProofSections";
import { GOOGLE_REVIEWS } from "@/lib/google-reviews";
import { posterFor } from "@/lib/video-poster";

// MOCK-UP (Dec 23, 2026): the checkout form isn't wired yet. When the GHL
// form arrives, replace <CheckoutPlaceholder /> with <FormEmbed formId=… />.
export const metadata: Metadata = {
  title: "The Starter Package",
  description:
    "Start training with Cali K9: 2 private sessions with a certified trainer plus 4 live group Zoom classes, for a one-time $497.",
  robots: { index: false, follow: false },
};

const PRICE = "$497";
const LOCATIONS = ["San Jose, CA", "North Hollywood, CA", "Brooklyn, NY", "Miami, FL"];

const MINI_CELEBS = [
  { name: "Kevin Hart", image: "/images/celebs/kevin-hart.png" },
  { name: "Kendrick Lamar", image: "/images/celebs/kendrick-lamar.jpeg" },
  { name: "Demi Moore", image: "/images/celebs/demi-moore.png" },
  { name: "Jason Derulo", image: "/images/celebs/jason-derulo.png" },
];

const CDN = "https://assets.cdn.filesafe.space/9RVPGbjB6dCgPVsRbKEE/media";

// Real client videos already used on /academy, /free-masterclass and the eval pages.
const CLIENT_VIDEOS = [
  { name: "Manuel & Riyo", src: `${CDN}/6a96e0b528f06327141e25a1.mp4` },
  { name: "Michelle & Yolo", src: `${CDN}/6a96e0d728f06327141e28b7.mp4` },
  { name: "Sam & Jax", label: "Reactive \u2192 Calm", src: `${CDN}/6a985a23a1f3f48f4b9d915b.mp4` },
  { name: "Jen & Prince", label: "No Control \u2192 Reliable Obedience", src: `${CDN}/6a96deb8389c8c461406b4ad.mp4` },
  { name: "Rachel & Zara", label: "Poor Recall \u2192 Off-Leash Reliability", src: `${CDN}/6a96ded3389c8c461406b7da.mp4` },
  { name: "Kristen", src: `${CDN}/6a96dee5c7069f4fc79a363b.mp4` },
  { name: "Courtney", src: `${CDN}/6a96df0cfac7854efe093ca3.mp4` },
  { name: "VIP Client, Miami", src: `${CDN}/6a96df1efac7854efe093e8f.mp4` },
];

// YouTube testimonials from /testimonials.
const YOUTUBE_TESTIMONIALS = [
  { id: "HJ6Jh9DHAwI", title: "Steph Curry" },
  { id: "CMp3MQXgifo", title: "Working With Kevin Hart" },
  { id: "HLFXLmNS-0c", title: "Mylene" },
  { id: "J6HDoPJZUpg", title: "Dee and Her Frenchie" },
  { id: "_bkEiPII-X4", title: "Chelsea" },
  { id: "hxP9Y7SWZyo", title: "Miriam" },
];

const STEPS = [
  {
    n: "01",
    title: "Grab Your Spot",
    body: "Check out below and our team reaches out to schedule your first private session.",
  },
  {
    n: "02",
    title: "2 Private Sessions",
    body: "One-on-one with a certified Cali K9 trainer. We learn your dog, tackle your biggest problem first, and show you exactly what to practice.",
  },
  {
    n: "03",
    title: "4 Group Zoom Classes",
    body: "Live classes with a Cali K9 trainer from your living room. Keep the momentum going, ask questions and fix what comes up between sessions.",
  },
];

const FOR_YOU = [
  "Your dog pulls, jumps, barks or ignores you, and you want a real plan",
  "You just brought home a puppy or a rescue and want to start right",
  "You want to try Cali K9 before committing to a bigger program",
  "You want hands-on help from a trainer, not just videos",
];

const FAQS = [
  {
    q: "Where do the private sessions happen?",
    a: "At a Cali K9 facility: San Jose, North Hollywood, Brooklyn or Miami. You and your dog attend together so you learn the handling yourself.",
  },
  {
    q: "How do the group Zoom classes work?",
    a: "They're live classes on Zoom led by a certified Cali K9 trainer. Join from home with your dog, train along, and get your questions answered in real time.",
  },
  {
    q: "What if my dog needs more than this?",
    a: "The Starter Package is the first step. After your sessions, your trainer can recommend whether to keep going with a bigger package like Elite.",
  },
  {
    q: "Is there a refund?",
    a: "All sales are final. If you're not sure the package is the right fit for your dog, contact our team before you buy and we'll help you choose.",
  },
];

function CheckoutPlaceholder() {
  return (
    <div id="checkout" className="bg-white/[0.07] border border-white/[0.15] rounded-xl p-7 scroll-mt-28">
      <div className="font-ui text-base font-bold tracking-[2px] uppercase text-white/85 mb-4">
        Get The Starter Package
      </div>
      <ul className="list-none p-0 m-0 mb-5">
        {["2 Private Training Sessions", "4 Group Zoom Training Classes"].map((item) => (
          <li key={item} className="font-body text-[15px] text-white/80 py-2 pl-7 relative border-b border-white/[0.08] last:border-b-0">
            <span className="absolute left-0 text-green-500 font-bold">&#10003;</span>
            {item}
          </li>
        ))}
      </ul>
      <div className="flex items-baseline justify-between mb-5">
        <span className="font-ui text-sm font-bold tracking-[2px] uppercase text-white/50">Total</span>
        <span className="font-display text-[44px] leading-none text-white">{PRICE}</span>
      </div>
      <div className="rounded-lg border-2 border-dashed border-white/25 bg-white/[0.04] h-[420px] flex flex-col items-center justify-center text-center px-6">
        <div className="font-ui text-sm font-bold tracking-[2px] uppercase text-white/60 mb-2">Checkout form</div>
        <p className="font-body text-[14px] text-white/45 leading-relaxed">
          The GoHighLevel order form goes here.
        </p>
      </div>
    </div>
  );
}

function CheckoutButton({ label = "Get Started for $497 \u2192" }: { label?: string }) {
  return (
    <a href="#checkout" className="btn btn-gold btn-lg">
      {label}
    </a>
  );
}

export default function StarterPackagePage() {
  return (
    <main>
      <ServiceHero
        sidebar={<CheckoutPlaceholder />}
        intro={
          <>
            <StarsRow />
            <span className="font-ui text-[14px] font-bold tracking-[3px] uppercase text-[#93b4ff] block mb-3">
              New &middot; The Easiest Way To Start
            </span>
            <h1
              className="font-display text-[clamp(36px,5vw,56px)] leading-[1.05] tracking-[1px] uppercase mb-5"
              style={{
                background: "linear-gradient(135deg, #ffffff 0%, #93b4ff 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              <em className="italic" style={{ WebkitTextFillColor: "#fff" }}>
                The Starter Package
              </em>
            </h1>
            <p className="font-body text-[19px] text-white/85 leading-relaxed mb-6">
              Hands-on training with a certified Cali K9 trainer, plus live group
              classes from home. Everything you need to start turning your dog
              around, for one simple price.
            </p>

            <video
              className="w-full h-auto rounded-lg mb-6 block bg-black"
              poster="https://assets.cdn.filesafe.space/9RVPGbjB6dCgPVsRbKEE/media/67f5b65ea327bf4786ed6f6c.png"
              controls
              playsInline
              preload="metadata"
            >
              <source
                src="https://assets.cdn.filesafe.space/9RVPGbjB6dCgPVsRbKEE/media/67f5b5e93116e652821a1357.mp4"
                type="video/mp4"
              />
            </video>

            <div className="font-ui text-xs font-bold tracking-[2px] uppercase text-white/45 mb-3">
              Private sessions at our facilities in:
            </div>
            <div className="flex flex-wrap gap-2 mb-8">
              {LOCATIONS.map((city) => (
                <span
                  key={city}
                  className="inline-flex items-center gap-1.5 font-ui text-[14px] font-semibold tracking-[0.5px] text-white/85 bg-white/[0.08] border border-white/[0.16] rounded-full px-3.5 py-1.5"
                >
                  <span aria-hidden="true">📍</span> {city}
                </span>
              ))}
            </div>
          </>
        }
      >
        <hr className="border-0 border-t border-white/[0.12] mt-0 mb-9" />

        <PackageHeading as="h2">The Starter Package</PackageHeading>

        <p className="font-body text-base text-white/70 leading-relaxed mb-6">
          Two private sessions give your dog a real foundation, one-on-one with
          your trainer. Four live group Zoom classes keep you practicing at home,
          so the progress sticks.
        </p>

        <PackageList
          title="What's Included:"
          items={[
            "2 Private Training Sessions",
            "4 Group Zoom Training Classes",
            "Obedience",
            "Problem Solving Techniques",
          ]}
        />

        <PriceBlock price={PRICE} note="one-time payment" />

        <div className="mb-10">
          <CheckoutButton />
        </div>

        <hr className="border-0 border-t border-white/[0.12] my-9" />

        <div className="flex items-center gap-6 my-2 mb-8 max-md:flex-col max-md:text-center">
          <Image
            src="/images/celebs/steph-curry.png"
            alt="Stephen Curry"
            width={160}
            height={160}
            className="shrink-0 w-20 h-20 rounded-full object-cover object-top border-2 border-white/15"
          />
          <div>
            <p className="font-body text-[17px] italic text-white/80 leading-relaxed">
              &ldquo;They are listening to me now. Jas took care of my boys. He
              got them straight. They got the best dog trainer right
              here.&rdquo;
            </p>
            <p className="font-ui text-base font-bold tracking-[1px] text-white/50 mt-2 not-italic">
              STEPHEN CURRY, NBA Champion, Golden State Warriors
            </p>
          </div>
        </div>

        <CelebMiniGrid celebs={MINI_CELEBS} />
      </ServiceHero>

      {/* ── How it works ── */}
      <section className="py-20 max-md:py-12 bg-white">
        <div className="max-w-[1100px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <SectionHead eyebrow="How It Works" title="FROM CHAOS TO CALM IN 3 STEPS" />
          <div className="grid grid-cols-3 gap-6 max-md:grid-cols-1">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-xl border border-border bg-cream p-7">
                <div className="font-display text-[44px] leading-none text-blue-500 mb-3">{s.n}</div>
                <h3 className="font-display text-[24px] leading-[1.05] text-ink mb-3 uppercase">{s.title}</h3>
                <p className="font-body text-[15.5px] text-gray-muted leading-relaxed">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Who it's for ── */}
      <section
        className="py-20 max-md:py-12"
        style={{ background: "linear-gradient(135deg, #0A1A5C 0%, #122E85 50%, #1A3FAB 100%)" }}
      >
        <div className="max-w-[820px] mx-auto px-10 max-md:px-6 max-[480px]:px-4 text-center">
          <span className="font-ui text-[15px] font-semibold tracking-[4px] uppercase text-white/50 block mb-3">
            Is This For You?
          </span>
          <h2 className="font-display text-[clamp(28px,3.5vw,42px)] leading-[1.05] text-white mb-8">
            THE STARTER PACKAGE IS PERFECT IF&hellip;
          </h2>
          <ul className="list-none p-0 m-0 text-left max-w-[620px] mx-auto mb-10">
            {FOR_YOU.map((item) => (
              <li key={item} className="font-body text-[17px] text-white/85 leading-normal py-3.5 pl-9 relative border-b border-white/[0.1] last:border-b-0">
                <span className="absolute left-0 top-3.5 text-green-500 font-bold text-lg">&#10003;</span>
                {item}
              </li>
            ))}
          </ul>
          <CheckoutButton />
        </div>
      </section>

      {/* ── Real dogs, real results ── */}
      <BeforeAfterVideos cta={<CheckoutButton />} />

      {/* ── Client video testimonials ── */}
      <section className="py-20 max-md:py-12 bg-white border-t border-border">
        <div className="max-w-[1100px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <SectionHead
            eyebrow="Client Stories"
            title="HEAR IT FROM OUR CLIENTS"
            sub="Real owners and real dogs, in their own words."
          />
          <div className="grid grid-cols-4 gap-5 max-lg:grid-cols-2 max-sm:grid-cols-1">
            {CLIENT_VIDEOS.map((v) => (
              <div key={v.src}>
                <video
                  poster={posterFor(v.src)}
                  className="w-full aspect-video rounded-xl bg-black shadow-md"
                  controls
                  playsInline
                  preload="none"
                >
                  <source src={v.src} type="video/mp4" />
                </video>
                {v.label && (
                  <div className="font-ui text-[12px] font-bold tracking-[1.5px] uppercase text-blue-500 mt-3">{v.label}</div>
                )}
                <div className={`font-ui text-sm font-bold tracking-[1px] uppercase text-ink ${v.label ? "mt-1" : "mt-3"}`}>{v.name}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 max-md:py-12 bg-blue-700">
        <div className="max-w-[1100px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <p className="font-ui text-[15px] font-semibold tracking-[4px] uppercase text-blue-400 text-center mb-3">
            More Client Stories
          </p>
          <h2 className="font-display text-[clamp(30px,4vw,46px)] leading-[0.95] text-white text-center mb-10">
            FROM STEPH CURRY TO EVERYDAY FAMILIES
          </h2>
          <div className="grid grid-cols-3 max-lg:grid-cols-2 max-sm:grid-cols-1 gap-5 mb-10">
            {YOUTUBE_TESTIMONIALS.map((v) => (
              <div key={v.id} className="flex flex-col gap-2.5">
                <div className="relative pb-[56.25%] h-0 overflow-hidden rounded-lg bg-black/40">
                  <iframe
                    src={`https://www.youtube.com/embed/${v.id}`}
                    title={`${v.title} testimonial`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    loading="lazy"
                    className="absolute inset-0 w-full h-full border-none"
                  />
                </div>
                <p className="font-ui text-[15px] font-semibold tracking-wide uppercase text-white/85 px-0.5">{v.title}</p>
              </div>
            ))}
          </div>
          <div className="text-center">
            <CheckoutButton />
          </div>
        </div>
      </section>

      {/* ── Google reviews ── */}
      <section className="py-16 max-md:py-10 bg-cream">
        <div className="max-w-[1100px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <SectionHead eyebrow="Google Reviews · 5 Stars" title="WHAT OUR CLIENTS SAY" />
          <div className="columns-3 gap-5 max-lg:columns-2 max-sm:columns-1">
            {GOOGLE_REVIEWS.map((r) => (
              <GoogleReviewCard key={r.name} {...r} />
            ))}
          </div>
        </div>
      </section>

      {/* ── Meet Jas ── */}
      <MeetJas />

      {/* ── FAQ ── */}
      <section className="py-20 max-md:py-12 bg-white">
        <div className="max-w-[820px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <SectionHead eyebrow="Questions" title="FREQUENTLY ASKED" />
          <div className="divide-y divide-border border-y border-border">
            {FAQS.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex items-center justify-between cursor-pointer list-none font-ui text-[17px] font-bold text-ink">
                  {f.q}
                  <span className="text-blue-500 text-2xl leading-none transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="font-body text-[15.5px] text-gray-muted leading-relaxed mt-3">{f.a}</p>
              </details>
            ))}
          </div>
          <p className="font-body text-[13px] text-gray-muted text-center mt-6">
            Requirements: dog must not be in heat, no active injury, vaccinations current, and the handler attends every session.
          </p>
        </div>
      </section>

      <CelebGrid />

      {/* ── Final CTA ── */}
      <section className="py-20 max-md:py-12 bg-ink text-center">
        <div className="max-w-[720px] mx-auto px-6">
          <span className="font-ui text-[15px] font-semibold tracking-[4px] uppercase text-white/50 block mb-3">
            Get Started
          </span>
          <h2 className="font-display text-[clamp(30px,4vw,48px)] leading-[1.02] text-white mb-4">
            YOUR DOG&rsquo;S FRESH START BEGINS HERE
          </h2>
          <p className="font-body text-[17px] text-white/70 leading-relaxed mb-8">
            2 private sessions, 4 live group Zoom classes, one price: {PRICE}.
          </p>
          <CheckoutButton label={"Get The Starter Package \u2192"} />
        </div>
      </section>
    </main>
  );
}
