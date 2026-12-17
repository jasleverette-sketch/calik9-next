import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DOG_TYPES, RESULTS, isDogType } from "@/app/free-behavior-assessment/results/content";
import ResultPage from "@/app/free-behavior-assessment/results/[type]/ResultPage";

// Short result links for texting leads: /ba/results/{pushy|fearful|untrained}.
// Same page as /free-behavior-assessment/results/[type] (that long URL still works).
export const dynamicParams = false;

export function generateStaticParams() {
  return DOG_TYPES.map((type) => ({ type }));
}

export async function generateMetadata({ params }: { params: Promise<{ type: string }> }): Promise<Metadata> {
  const { type } = await params;
  if (!isDogType(type)) return {};
  const r = RESULTS[type];
  return {
    title: `${r.metaTitle} — Free Behavior Assessment Results`,
    description: r.tagline,
    // Personal result page. Keep out of search.
    robots: { index: false, follow: false },
  };
}

export default async function ShortAssessmentResultPage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (!isDogType(type)) notFound();
  return <ResultPage type={type} />;
}
