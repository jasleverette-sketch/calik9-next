import { notFound } from "next/navigation";
import PlanPage from "@/components/secondclose/PlanPage";
import { staffName } from "@/lib/secondclose/auth";
import { getDb } from "@/lib/secondclose/db";
import { previewPlan } from "@/lib/secondclose/page";

/** Exactly what the customer sees. Nothing done here is recorded. */
export default async function Preview({ params }: { params: Promise<{ id: string }> }) {
  if (!(await staffName())) return null;
  const { id } = await params;
  const view = /^[0-9a-f-]{36}$/i.test(id) ? await previewPlan(await getDb(), id) : null;
  if (!view) notFound();
  return <PlanPage view={view} token={null} />;
}
