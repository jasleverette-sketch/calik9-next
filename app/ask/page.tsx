import type { Metadata } from "next";
import AskJas from "./AskJas";
import CtaBlock from "@/components/CtaBlock";

export const metadata: Metadata = {
  title: "Ask Jas",
  description:
    "Ask Jas Leverette's training library any dog question. Answers come from Jas's own videos, Cali K9 Academy lessons and Canine Intervention.",
  // Preview: keep out of search until launch.
  robots: { index: false, follow: false },
};

export default function AskPage() {
  return (
    <>
      <section
        className="relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #122E85 0%, #122E85 50%, #1A3FAB 100%)" }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }}
          aria-hidden="true"
        />
        <div className="relative max-w-[900px] mx-auto px-10 max-md:px-6 max-[480px]:px-4 pt-[96px] pb-16 max-md:pt-[84px] max-md:pb-10">
          <span className="font-ui text-[15px] font-semibold tracking-[4px] uppercase block mb-3 text-blue-400">
            Cali K9® Training Library
          </span>
          <h1 className="font-display text-white text-[clamp(52px,8vw,96px)] leading-[0.9] mb-4">Ask Jas</h1>
          <p className="font-body text-white/75 text-[17px] leading-relaxed max-w-[620px] mb-8">
            Tell us what your dog is doing. You get an answer built from Jas Leverette&apos;s own videos, Academy
            lessons and Canine Intervention, with the clips it came from.
          </p>
          <AskJas />
        </div>
      </section>
      <CtaBlock
        eyebrow="Want Jas's full system?"
        heading="Train with Cali K9"
        description="Get step-by-step lessons in the Cali K9 Academy, or talk to a behavior specialist about your dog."
        primaryCta={{ label: "Explore the Academy", href: "/academy-menu" }}
        secondaryCta={{ label: "Book an Evaluation", href: "/evaluation-with-behavior-specialist" }}
      />
    </>
  );
}
