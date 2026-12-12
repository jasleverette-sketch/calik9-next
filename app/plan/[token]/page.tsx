import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import PlanPage, { PlanUnavailable } from "@/components/secondclose/PlanPage";
import { getDb } from "@/lib/secondclose/db";
import { lookupPlan } from "@/lib/secondclose/page";

// One route for every customer. The content is read from the database on each
// visit, so edits, expiry and switching a page off take effect immediately.

export const dynamic = "force-dynamic";

// The same for everyone: link previews and browser history never show a name.
export const metadata: Metadata = {
  title: "Your Training Plan",
  description: "A personal page from Cali K9.",
  openGraph: { title: "Your Training Plan", description: "A personal page from Cali K9.", siteName: "Cali K9®", type: "website" },
  robots: { index: false, follow: false, noarchive: true, nosnippet: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const plan = await lookupPlan(await getDb(), token, new Date());
  if (plan.kind === "missing") notFound();
  if (plan.kind === "expired") return <PlanUnavailable expired />;
  return <PlanPage view={plan.view} token={token} />;
}
