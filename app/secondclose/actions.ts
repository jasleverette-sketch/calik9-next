"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { start } from "workflow/api";
import * as admin from "@/lib/secondclose/admin";
import { endSession, passwordMatches, staffName, startSession } from "@/lib/secondclose/auth";
import { isDemo } from "@/lib/secondclose/config";
import { getDeps, type Deps } from "@/lib/secondclose/deps";
import { audit, describeError } from "@/lib/secondclose/errors";
import { deliver } from "@/lib/secondclose/followup";
import { deleteEvaluation } from "@/lib/secondclose/maintenance";
import { processCallWorkflow, sendFollowUpWorkflow } from "@/workflows/secondclose";

export type FormState = { ok: boolean; message: string } | null;

export async function signIn(form: FormData) {
  const name = String(form.get("name") || "").trim();
  if (!name || !passwordMatches(String(form.get("password") || ""))) {
    await new Promise((r) => setTimeout(r, 1000)); // slow down guessing
    redirect("/secondclose?error=1");
  }
  await startSession(name);
  redirect("/secondclose");
}

export async function signOut() {
  await endSession();
  redirect("/secondclose");
}

/** Every action goes through here: check sign-in, run, start any workflow, report back. */
async function act(fn: (deps: Deps, actor: string) => Promise<admin.ActionResult>): Promise<FormState> {
  const actor = await staffName();
  if (!actor) return { ok: false, message: "You are signed out. Reload the page and sign in." };
  try {
    const deps = await getDeps();
    const r = await fn(deps, actor);
    if (r.ok && r.start) {
      if (r.start.workflow === "call") await start(processCallWorkflow, [r.start.id]);
      // On Vercel, demo data lives in this one process, so a background worker would not find it.
      else if (isDemo() && process.env.VERCEL) await deliver(deps, r.start.id);
      else await start(sendFollowUpWorkflow, [r.start.id]);
    }
    revalidatePath("/secondclose", "layout");
    return { ok: r.ok, message: r.message };
  } catch (e) {
    const { code } = describeError(e);
    console.error("[secondclose] dashboard action failed:", code);
    return { ok: false, message: `Something went wrong (${code}). Nothing was sent. Try again.` };
  }
}

const id = (f: FormData) => String(f.get("id") || "");
const text = (f: FormData, k: string) => String(f.get(k) || "").trim();
const lines = (f: FormData, k: string) => text(f, k).split("\n").map((s) => s.trim()).filter(Boolean);

export const approveAction = async (_: FormState, f: FormData) =>
  act((d, who) => admin.approve(d, id(f), who, { confirmedNotPurchased: f.get("confirmed") === "on" }));
export const generateAction = async (_: FormState, f: FormData) =>
  act((d, who) => admin.generate(d, id(f), who, { programId: text(f, "programId"), salespersonId: text(f, "salespersonId") }));
export const suppressAction = async (_: FormState, f: FormData) => act((d, who) => admin.suppress(d, id(f), who));
export const revokeAction = async (_: FormState, f: FormData) => act((d, who) => admin.revokePage(d, id(f), who));
export const retryAction = async (_: FormState, f: FormData) => act((d, who) => admin.retry(d, id(f), who));
export const retryCallAction = async (_: FormState, f: FormData) => act((d, who) => admin.retryCall(d, id(f), who));
export const outboundAction = async (_: FormState, f: FormData) => act((d, who) => admin.setOutbound(d, f.get("enabled") === "true", who));
export const settleAction = async (_: FormState, f: FormData) => act((d, who) => admin.settleUnclear(d, id(f), who, f.get("sent") === "true"));

export const editAction = async (_: FormState, f: FormData) =>
  act((d, who) => {
    const faqIds = f.getAll("faqId").map(String).filter(Boolean);
    return admin.edit(d, id(f), who, {
      headline: text(f, "headline"), introduction: text(f, "introduction"), goals: lines(f, "goals"),
      challengesSummary: text(f, "challengesSummary"), whyRecommended: text(f, "whyRecommended"),
      faqs: faqIds.map((faqId) => ({ faqId, question: text(f, `faq:${faqId}`) })),
      nextSteps: lines(f, "nextSteps"), primaryCta: text(f, "primaryCta"), secondaryCta: text(f, "secondaryCta"), sms: text(f, "sms"),
    });
  });

export async function deleteAction(_: FormState, f: FormData): Promise<FormState> {
  const r = await act(async (d, who) => {
    await deleteEvaluation(d.db, id(f));
    await audit(d.db, who, "deleted", null);
    return { ok: true, message: "Deleted." };
  });
  if (r?.ok) redirect("/secondclose");
  return r;
}
