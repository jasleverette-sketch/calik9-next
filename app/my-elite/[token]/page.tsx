import type { Metadata } from "next";
import Link from "next/link";
import { openPortal } from "@/lib/elite/open";
import { getState } from "@/lib/elite/portal";
import Portal from "@/components/elite/Portal";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "My Elite Training",
  robots: { index: false, follow: false },
};

function Message({ title, text }: { title: string; text: string }) {
  return (
    <section className="min-h-screen bg-ink text-white flex items-center justify-center px-6 text-center">
      <div className="max-w-[460px]">
        <h1 className="font-display text-[44px] leading-none mb-4">{title}</h1>
        <p className="font-body text-lg text-white/75 mb-7">{text}</p>
        <Link href="/contact-us" className="btn btn-white">Contact the team</Link>
      </div>
    </section>
  );
}

export default async function MyElitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let state;
  try {
    const portal = await openPortal(token);
    state = portal && (await getState(portal));
  } catch (e) {
    console.error("elite-portal page", e instanceof Error ? e.message : e);
    return <Message title="WE COULDN'T LOAD YOUR SESSIONS" text="Your bookings are safe. Please refresh in a minute." />;
  }
  if (!state) return <Message title="THIS LINK ISN'T ACTIVE" text="Open the newest link in your Cali K9 email, or contact the team and we'll send it again." />;
  return <Portal token={token} initial={state} />;
}
