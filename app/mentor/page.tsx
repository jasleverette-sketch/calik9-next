import type { Metadata } from "next";
import { cookies } from "next/headers";
import MentorChat from "./MentorChat";
import { MENTOR_COOKIE, sessionIsValid } from "@/lib/ask-jas/mentor-auth";

export const metadata: Metadata = {
  title: "Mentor AI",
  description: "Jas Leverette's AI coach for Cali K9 Trainer & Business Mentorship members.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function MentorPage() {
  const signedIn = sessionIsValid((await cookies()).get(MENTOR_COOKIE)?.value);
  return (
    <section
      className="relative overflow-hidden min-h-[80vh]"
      style={{ background: "linear-gradient(135deg, #0a1a5c 0%, #122E85 55%, #1A3FAB 100%)" }}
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
      <div className="relative max-w-[960px] mx-auto px-10 max-md:px-6 max-[480px]:px-4 pt-[96px] pb-20 max-md:pt-[84px]">
        <span className="font-ui text-[15px] font-semibold tracking-[4px] uppercase block mb-3 text-amber-400">
          Trainer &amp; Business Mentorship
        </span>
        <h1 className="font-display text-white text-[clamp(48px,7vw,88px)] leading-[0.9] mb-4">Mentor AI</h1>
        <p className="font-body text-white/75 text-[17px] leading-relaxed max-w-[640px] mb-8">
          Your 24/7 coach from Jas. Ask about training, coaching owners, consultations and sales, content, ads,
          GoHighLevel, your team or your numbers. Answers come from the From Trainer to CEO guide and Jas&apos;s own
          lessons and calls.
        </p>
        <MentorChat signedIn={signedIn} />
      </div>
    </section>
  );
}
