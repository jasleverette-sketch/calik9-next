import Image from "next/image";
import { CONTACT } from "@/lib/secondclose/knowledge";
import type { PlanView } from "@/lib/secondclose/page";
import { CtaLink, Faqs, NextStepPicker, PageView, PlanVideo } from "./PlanInteractive";

const WRAP = "mx-auto w-full max-w-[720px] px-5 sm:px-6";
const H2 = "font-display text-[34px] leading-none text-ink sm:text-[42px]";

export function PlanHeader({ phone }: { phone: PlanView["phone"] }) {
  return (
    <header className="border-b-2 border-blue-500 bg-white">
      <div className="mx-auto flex h-[68px] max-w-[1140px] items-center justify-between px-5 sm:px-6">
        {/* A full page load on purpose: the public site's scripts must not start while this private page is open. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="inline-flex items-center"><Image src="/images/logo.webp" alt="Cali K9® logo" width={350} height={54} className="h-7 w-auto sm:h-8" priority /></a>
        <a href={phone.href} className="inline-flex min-h-[44px] items-center font-ui text-[15px] font-bold tracking-[1px] text-blue-500">{phone.display}</a>
      </div>
    </header>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="mt-[3px] h-5 w-5 flex-shrink-0 text-blue-500">
      <path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** One customer's plan. The same component renders the live page and the staff preview. */
export default function PlanPage({ view, token }: { view: PlanView; token: string | null }) {
  const { program, video, reviews } = view;
  const dog = view.dogName;
  return (
    <div className="bg-white">
      <PageView token={token} />
      <PlanHeader phone={view.phone} />

      <section className="relative overflow-hidden text-white" style={{ background: "linear-gradient(135deg, #061225 0%, #122E85 60%, #1A3FAB 100%)" }}>
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-[360px] w-[360px] rounded-full" style={{ background: "radial-gradient(circle, rgba(106,159,255,0.22) 0%, transparent 70%)" }} />
        <div className={`${WRAP} relative py-12 sm:py-16`}>
          <p className="font-ui text-[14px] font-bold uppercase tracking-[2px] text-blue-200">{dog ? `Prepared for you and ${dog}` : "Prepared for you and your dog"}</p>
          <h1 className="mt-3 text-balance font-display text-[clamp(44px,11vw,72px)] leading-[0.95]">{view.headline}</h1>
          <p className="mt-5 text-[18px] leading-relaxed text-white/90">{view.introduction}</p>
          {view.salespersonName && <p className="mt-5 text-[17px] font-semibold text-white">{view.salespersonName}, Cali K9</p>}
        </div>
      </section>

      <section className={`${WRAP} py-12 sm:py-16`}>
        <h2 className={H2}>What you want</h2>
        <ul className="mt-5 space-y-3">
          {view.goals.map((g) => <li key={g} className="flex gap-3 text-[18px] text-ink"><Check />{g}</li>)}
        </ul>
        <h2 className={`${H2} mt-10`}>Where things are now</h2>
        <p className="mt-4 text-[18px] text-ink">{view.challengesSummary}</p>
      </section>

      <section className="bg-cream py-12 sm:py-16">
        <div className={WRAP}>
          <h2 className={H2}>The plan for {dog ?? "your dog"}</h2>
          <p className="mt-4 text-[18px] text-ink">{view.whyRecommended}</p>
          <div className="mt-8 overflow-hidden rounded-xl bg-white shadow-md">
            <div className="bg-blue-700 px-5 py-6 text-white sm:px-8">
              <h3 className="text-balance font-display text-[30px] leading-none sm:text-[36px]">{program.name}</h3>
              <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
                <span className="font-display text-[40px] leading-none">{program.priceLabel}</span>
                <span className="text-[16px] text-white/85">{program.priceNote}</span>
              </p>
            </div>
            <div className="px-5 py-6 sm:px-8 sm:py-8">
              <p className="text-[17px] text-ink">{program.description}</p>
              <h4 className="mt-6 font-ui text-[16px] font-bold uppercase tracking-[1px] text-ink">What&rsquo;s included</h4>
              <ul className="mt-3 space-y-2.5">
                {program.includes.map((i) => <li key={i} className="flex gap-3 text-[17px] text-ink"><Check />{i}</li>)}
              </ul>
              {view.locations.length > 0 && <p className="mt-6 text-[16px] text-gray-muted">Training locations: {view.locations.join(" · ")}</p>}
              {program.fitNote && <p className="mt-3 text-[16px] text-gray-muted">{program.fitNote}</p>}
              <CtaLink token={token} kind="primary_cta" href={view.primaryCta.href} className="btn btn-blue btn-lg mt-7 w-full">{view.primaryCta.label}</CtaLink>
            </div>
          </div>
        </div>
      </section>

      {(video || reviews.length > 0) && (
        <section className={`${WRAP} py-12 sm:py-16`}>
          <h2 className={H2}>{video ? "See the work" : "From other owners"}</h2>
          {video && (
            <figure className="mt-6 overflow-hidden rounded-xl bg-ink shadow-md">
              <PlanVideo token={token} video={video} />
              <figcaption className="px-5 py-4 text-[16px] text-white">
                <span className="font-semibold">{video.title}</span>
                {video.before && video.after && <span className="text-white/80">. {video.before} to {video.after.toLowerCase()}.</span>}
              </figcaption>
            </figure>
          )}
          {reviews.map((r) => (
            <blockquote key={r.name} className="mt-8 border-t border-border pt-6">
              <p className="text-[17px] text-ink">&ldquo;{r.text}&rdquo;</p>
              <footer className="mt-3 text-[16px] font-semibold text-ink">{r.name}<span className="font-normal text-gray-muted">{r.place ? ` · ${r.place}` : ""} · Google review</span></footer>
            </blockquote>
          ))}
          <p className="mt-8 text-[15px] text-gray-muted">Every dog is different, and results vary.</p>
        </section>
      )}

      {view.faqs.length > 0 && (
        <section className={`${WRAP} pb-12 sm:pb-16 ${video || reviews.length ? "" : "pt-12 sm:pt-16"}`}>
          <h2 className={`${H2} mb-5`}>Questions you may have</h2>
          <Faqs token={token} faqs={view.faqs} />
        </section>
      )}

      <section className="bg-off py-12 sm:py-16">
        <div className={WRAP}>
          <h2 className={H2}>Next steps</h2>
          <ol className="mt-5 space-y-3">
            {view.nextSteps.map((s, i) => (
              <li key={s} className="flex gap-4 text-[18px] text-ink"><span aria-hidden="true" className="font-display text-[26px] leading-none text-blue-500">{i + 1}</span>{s}</li>
            ))}
          </ol>
          <h2 className={`${H2} mb-5 mt-12`}>Where would you like to go from here?</h2>
          <NextStepPicker token={token} seller={view.salespersonName} primaryCta={view.primaryCta} phone={view.phone} hasPaymentFaq={view.faqs.some((f) => f.id === "payment_plans")} />
          <p className="mt-10 text-center text-[17px] text-ink">
            <CtaLink token={token} kind="secondary_cta" href={view.secondaryCta.href} className="inline-flex min-h-[44px] items-center font-semibold text-blue-500 underline underline-offset-4">{view.secondaryCta.label}</CtaLink>
          </p>
        </div>
      </section>

      <footer className="bg-[#0D111C] py-8 text-[15px] text-white/75">
        <div className={WRAP}>
          <p>This is a private page made for you. The link expires on its own.</p>
          <p className="mt-3 flex flex-wrap gap-x-5">
            {[["/company-policies", "Company Policies"], ["/refund-policy", "Refund Policy"], ["/privacy-policy", "Privacy Policy"]].map(([href, label]) => (
              <a key={href} href={href} className="inline-flex min-h-[44px] items-center underline underline-offset-4">{label}</a>
            ))}
          </p>
        </div>
      </footer>
    </div>
  );
}

/** Wrong, expired or switched-off links. Says nothing about whose page it was. */
export function PlanUnavailable({ expired }: { expired: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <PlanHeader phone={{ display: CONTACT.phoneDisplay, href: CONTACT.phoneHref }} />
      <div className={`${WRAP} flex flex-1 flex-col items-start justify-center py-16`}>
        <h1 className="text-balance font-display text-[clamp(40px,10vw,60px)] leading-none text-ink">{expired ? "This page has expired" : "We couldn't find that page"}</h1>
        <p className="mt-4 text-[18px] text-ink">{expired
          ? "Personal training plans are only online for a limited time. Give us a call and we can go over yours together."
          : "The link may be incomplete. Try opening it again from the text we sent you, or give us a call."}</p>
        <a href={CONTACT.phoneHref} className="btn btn-blue btn-lg mt-8 max-sm:w-full">Call {CONTACT.phoneDisplay}</a>
      </div>
    </div>
  );
}
