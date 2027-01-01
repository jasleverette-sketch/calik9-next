import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Script from "next/script";

// Returning-client additional services menu (Cali K9 California).
// Launch prices to test alongside the current packages. Requests go to the
// GoHighLevel "Website/contact us" form at the bottom of the page.

export const metadata: Metadata = {
  title: "Returning Client Services",
  description:
    "Additional Cali K9 services for returning clients in California: real-world training, puppy foundations, the Graduate Training Club, reactivity work, in-home coaching and refreshers.",
  // In review: keep out of search until prices are confirmed.
  robots: { index: false, follow: false },
};

type Service = {
  name: string;
  price: string;
  priceNote?: string;
  included: string;
  description?: string;
  details: string[];
  note?: string;
};

// Launching first.
const FEATURED: Service[] = [
  {
    name: "Puppy Foundations",
    price: "$797",
    included: "Four private 60-minute sessions",
    details: ["Daily routines", "Crate comfort", "Puppy biting", "Handling", "Foundational skills"],
  },
  {
    name: "Real-World Training: Private",
    price: "$997",
    included: "Four private 60-minute sessions",
    details: ["Restaurant patios", "Public outings", "Greetings", "Real-world distractions"],
  },
  {
    name: "Real-World Training: Small Group",
    price: "$397",
    priceNote: "per dog",
    included: "Four weekly 60-minute classes",
    details: ["Maximum four dogs per class", "Real-world settings and distractions"],
    note: "Subject to suitability screening.",
  },
  {
    name: "Graduate Training Club",
    price: "$497",
    priceNote: "per year",
    included: "Two scheduled group classes per month",
    details: ["For eligible Cali K9 graduates", "Reserve your spot for each class"],
    note: "Reservation required.",
  },
];

const MORE: Service[] = [
  {
    name: "Leash Reactivity Focus Program",
    price: "$1,497",
    included: "Behavior assessment, five private sessions and a written practice plan",
    details: ["Initial behavior assessment", "Five private training sessions", "Written practice plan"],
    note: "Subject to suitability screening. Complex cases are quoted separately.",
  },
  {
    name: "Train While You Work",
    price: "$1,497",
    included: "Ten sessions in all",
    details: ["Eight 60-minute trainer-and-dog sessions", "Two 60-minute owner handoff lessons"],
  },
  {
    name: "In-Home Training",
    price: "$997",
    priceNote: "for four sessions",
    included: "Four private 60-minute sessions in your home",
    description:
      "Some of the hardest problems happen at home: barking and lunging at the door, jumping on guests, counter surfing, bolting out the front door, guarding food or furniture, and tension between dogs in the same house. Your Cali K9 trainer works on them where they actually happen, and gets everyone in the household on the same plan.",
    details: [
      "Door manners and visitors",
      "Jumping, counter surfing and furniture rules",
      "Household routines and boundaries",
      "Consistent handling across the family",
    ],
    note: "Availability is based on your proximity to a Cali K9 in-person training location.",
  },
  {
    name: "Recall & Adventure Foundations",
    price: "$797",
    included: "Four private 60-minute sessions",
    details: ["Recall", "Long-line handling", "Check-ins", "Trail manners"],
  },
  {
    name: "Graduate Refresher",
    price: "$197",
    priceNote: "per session, or $697 for four",
    included: "60-minute private sessions",
    details: ["For existing Cali K9 clients", "Targeted follow-up on what you need"],
  },
];

const TERMS = [
  "Prices are per dog unless stated otherwise.",
  "Private services include travel within our local service area. Additional travel is quoted before booking.",
  "Services are delivered by a Cali K9 trainer. Sessions with Jas are quoted separately.",
  "Reactivity and advanced group services require suitability screening.",
  "Already have sessions left in your package? We credit any overlapping sessions you already have.",
  "Need more than a focused program? We'll recommend the right full training package.",
];

const CURRENT_PROGRAMS = [
  { name: "Zoom Group Class", href: "/zoom-group-class" },
  { name: "In-Person Group Class", href: "/group-class" },
  { name: "Semi-Private Training", href: "/semi-private" },
];

const GHL_FORM_ID = "3I6L1xOWC6xU3z91ibrd"; // "ZT: Website/contact us Form - New"

function ServiceCard({ s, featured = false }: { s: Service; featured?: boolean }) {
  return (
    <article
      className={`h-full flex flex-col rounded-2xl p-7 max-md:p-5 border ${
        featured ? "bg-white border-blue-500/30 shadow-[0_10px_30px_rgba(26,63,171,0.12)]" : "bg-white border-border"
      }`}
    >
      <h3 className="font-display text-[clamp(22px,2.4vw,28px)] leading-[1.05] text-ink mb-3">{s.name.toUpperCase()}</h3>
      <div className="flex items-baseline gap-2 flex-wrap mb-1">
        <span className="font-display text-[40px] leading-none text-blue-500">{s.price}</span>
        {s.priceNote && <span className="font-ui text-[13px] font-semibold text-gray-muted">{s.priceNote}</span>}
      </div>
      <p className="font-body text-[15px] font-semibold text-ink mt-3 mb-3">{s.included}</p>
      {s.description && <p className="font-body text-[14.5px] text-ink/75 leading-relaxed mb-4">{s.description}</p>}
      <ul className="list-none p-0 m-0 flex flex-col gap-1.5 mb-5 flex-1">
        {s.details.map((d) => (
          <li key={d} className="flex items-start gap-2 font-body text-[14.5px] text-ink/75">
            <span className="text-blue-500 font-bold shrink-0">&#10003;</span> {d}
          </li>
        ))}
      </ul>
      {s.note && <p className="font-body text-[13px] text-gray-muted mb-5">{s.note}</p>}
      <a href="#request" className={`btn ${featured ? "btn-blue" : "btn-outline"} text-center w-full`}>
        Request This Service
      </a>
    </article>
  );
}

export default function ReturningClientsPage() {
  return (
    <>
      {/* ── Hero ── */}
      <section className="hero-standard relative overflow-hidden py-20 max-md:py-12">
        <div className="max-w-[1200px] mx-auto px-10 max-md:px-6 max-[480px]:px-4 grid grid-cols-[1.15fr_0.85fr] gap-12 items-center max-lg:grid-cols-1 max-lg:gap-8">
          <div>
            <div className="flex items-center gap-[14px] mb-6 flex-wrap">
              <span className="inline-flex items-center bg-white/15 border border-white/30 rounded-sm px-5 py-[9px] font-ui text-sm font-bold tracking-[2.5px] uppercase text-white">
                Returning Clients
              </span>
              <span className="font-ui text-sm font-bold tracking-[2px] uppercase text-[#7B8CC4]">Cali K9 California</span>
            </div>
            <h1 className="font-display text-[clamp(40px,6vw,72px)] leading-none tracking-[1px] text-white mb-5">
              KEEP TRAINING <span className="text-[#8A97C4]">WITH CALI K9</span>
            </h1>
            <p className="font-ui text-[18px] text-white/75 tracking-[0.5px] leading-[1.6] max-w-[600px] mb-9">
              You&rsquo;ve built the foundation. Now take it further with focused programs for the next
              stage: real-world outings, a new puppy, reactivity, recall, family routines or a quick
              refresher.
            </p>
            <div className="flex gap-4 flex-wrap max-[768px]:flex-col max-[768px]:items-stretch">
              <a href="#services" className="btn btn-white btn-lg">See Services &rarr;</a>
              <a href="#request" className="btn btn-outline-white btn-lg">Request a Service &rarr;</a>
            </div>
          </div>
          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
            <Image
              src="/images/dog-line-up.webp"
              alt="Trained dogs holding place on training boxes at a Cali K9 facility"
              fill
              priority
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 520px"
            />
          </div>
        </div>
      </section>

      {/* ── Launching first ── */}
      <section id="services" className="py-20 max-md:py-12 bg-off scroll-mt-20">
        <div className="max-w-[1240px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <span className="font-ui text-[14px] font-semibold tracking-[4px] uppercase text-blue-500 block mb-3">New for Returning Clients</span>
          <h2 className="font-display text-[clamp(32px,4.5vw,52px)] leading-[0.95] text-ink mb-3">START HERE</h2>
          <p className="font-body text-base text-gray-muted max-w-[640px] mb-10">
            Our most requested next steps for Cali K9 graduates.
          </p>
          <div className="grid grid-cols-4 gap-5 max-xl:grid-cols-2 max-md:grid-cols-1">
            {FEATURED.map((s) => (
              <ServiceCard key={s.name} s={s} featured />
            ))}
          </div>
        </div>
      </section>

      {/* ── More services ── */}
      <section className="py-20 max-md:py-12 bg-white">
        <div className="max-w-[1240px] mx-auto px-10 max-md:px-6 max-[480px]:px-4">
          <span className="font-ui text-[14px] font-semibold tracking-[4px] uppercase text-blue-500 block mb-3">Focused Programs</span>
          <h2 className="font-display text-[clamp(32px,4.5vw,52px)] leading-[0.95] text-ink mb-10">MORE WAYS TO KEEP TRAINING</h2>
          <div className="grid grid-cols-3 gap-5 max-lg:grid-cols-2 max-md:grid-cols-1">
            {MORE.map((s) => (
              <ServiceCard key={s.name} s={s} />
            ))}
          </div>
        </div>
      </section>

      {/* ── Terms + current programs ── */}
      <section className="py-16 max-md:py-10 bg-cream">
        <div className="max-w-[1100px] mx-auto px-10 max-md:px-6 max-[480px]:px-4 grid grid-cols-[1.4fr_1fr] gap-12 max-lg:grid-cols-1 max-lg:gap-8">
          <div>
            <h2 className="font-display text-[clamp(26px,3.5vw,38px)] leading-[0.95] text-ink mb-5">GOOD TO KNOW</h2>
            <ul className="list-none p-0 m-0 flex flex-col gap-3">
              {TERMS.map((t) => (
                <li key={t} className="flex items-start gap-2.5 font-body text-[15px] text-ink/80 leading-relaxed">
                  <span className="text-blue-500 font-bold shrink-0">&bull;</span> {t}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-display text-[clamp(26px,3.5vw,38px)] leading-[0.95] text-ink mb-5">ALSO FOR GRADUATES</h2>
            <div className="flex flex-col gap-3">
              {CURRENT_PROGRAMS.map((p) => (
                <Link
                  key={p.href}
                  href={p.href}
                  className="no-underline flex items-center justify-between bg-white border border-border rounded-lg px-5 py-4 font-ui text-[14px] font-bold tracking-[1.5px] uppercase text-ink hover:border-blue-500/50"
                >
                  {p.name} <span className="text-blue-500">&rarr;</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Request form ── */}
      <section id="request" className="py-20 max-md:py-12 bg-white scroll-mt-20">
        <div className="max-w-[720px] mx-auto px-6 max-[480px]:px-4">
          <div className="text-center mb-8">
            <span className="font-ui text-[14px] font-semibold tracking-[4px] uppercase text-blue-500 block mb-3">Request a Service</span>
            <h2 className="font-display text-[clamp(30px,4vw,46px)] leading-[0.95] text-ink mb-3">TELL US WHAT YOU NEED</h2>
            <p className="font-body text-base text-gray-muted">
              Send your details and the service you&rsquo;re interested in. Our team will confirm fit,
              scheduling and any credit from your current package.
            </p>
          </div>
          <div className="bg-off border border-border rounded-xl overflow-hidden">
            <iframe
              src={`https://api.leadconnectorhq.com/widget/form/${GHL_FORM_ID}`}
              id={`inline-${GHL_FORM_ID}`}
              title="Request a returning client service"
              className="w-full border-none block min-h-[720px]"
              data-layout="{'id':'INLINE'}"
              data-trigger-type="alwaysShow"
              data-activation-type="alwaysActivated"
              data-deactivation-type="neverDeactivate"
              data-form-name="ZT: Website/contact us Form - New"
              data-layout-iframe-id={`inline-${GHL_FORM_ID}`}
              data-form-id={GHL_FORM_ID}
            />
          </div>
        </div>
        <Script src="https://link.msgsndr.com/js/form_embed.js" strategy="afterInteractive" />
      </section>
    </>
  );
}
