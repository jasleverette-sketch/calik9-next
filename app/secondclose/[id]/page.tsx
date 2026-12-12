import Link from "next/link";
import { notFound } from "next/navigation";
import ActionForm from "@/components/secondclose/ActionForm";
import EditForm from "@/components/secondclose/EditForm";
import { getDetail, type Detail } from "@/lib/secondclose/admin";
import { CTA_LABELS, LINK_PLACEHOLDER } from "@/lib/secondclose/ai/schemas";
import { staffName } from "@/lib/secondclose/auth";
import type { Salesperson } from "@/lib/secondclose/config";
import { getDeps } from "@/lib/secondclose/deps";
import { faqById, faqsFor, programById, PROGRAMS } from "@/lib/secondclose/knowledge";
import { auditLabel, classificationLabel, eventLabel, messageLabel, money, person, purchaseLabel, reasonLabel, statusLabel, when } from "@/lib/secondclose/labels";
import { NEXT_STEP_OPTIONS } from "@/lib/secondclose/types";
import { approveAction, deleteAction, generateAction, retryAction, revokeAction, settleAction, suppressAction } from "../actions";

const CARD = "rounded-lg border border-border bg-white p-4 sm:p-5";
const H2 = "text-[18px] font-semibold";
const SELECT = "mt-1 mb-3 block w-full rounded-md border border-blue-100 bg-white px-3 py-2.5 text-[16px]";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!(await staffName())) return null;
  const { id } = await params;
  const { db, cfg } = await getDeps();
  const d = await getDetail(db, id);
  if (!d) notFound();
  const { row, ev, analysis, content, page, message, events, conversions, errors, calls, log } = d;
  const program = programById(ev.program_id);

  return (
    <main className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6">
      <Link href="/secondclose" className="inline-flex min-h-[44px] items-center font-semibold text-blue-500">All evaluations</Link>
      <h1 className="mt-1 text-[26px] font-semibold">{person(row.customer_first_name, row.customer_last_initial)}{row.dog_name && ` and ${row.dog_name}`}</h1>
      <p className="text-gray-muted">Evaluation {when(row.at)}{row.salesperson_name && ` with ${row.salesperson_name}`}</p>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_340px]">
        <div className="order-2 space-y-5 lg:order-1">
          {content && message && (
            <section className={CARD}>
              <h2 className={H2}>Text message</h2>
              <p className="mt-3 max-w-[460px] whitespace-pre-wrap rounded-lg bg-blue-50 p-4">{message.body.replace(LINK_PLACEHOLDER, "[link to their page]")}</p>
              <p className="mt-3 text-[15px]">{messageLabel(message.status)}{message.status_reason && message.status_reason !== "dry_run" && `. ${reasonLabel(message.status_reason)}`}{message.provider_status && `. GoHighLevel says: ${message.provider_status}`}</p>
              <p className="text-[15px] text-gray-muted">
                {message.sent_at ? `Sent ${when(message.sent_at)}. ` : ["draft", "scheduled", "held"].includes(message.status) ? `Planned for ${when(message.send_at)}, or the next allowed hour. ` : ""}
                {message.approved_by && `Approved by ${message.approved_by}, ${when(message.approved_at)}.`}
              </p>
            </section>
          )}

          {content && (
            <section className={CARD}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className={H2}>Their page</h2>
                <a href={`/secondclose/${id}/preview`} target="_blank" className="inline-flex min-h-[44px] items-center font-semibold text-blue-500">Open the full preview</a>
              </div>
              <p className="text-[15px] text-gray-muted">
                {page?.status === "active" ? `Live until ${when(page.expires_at)}` : page?.status === "revoked" ? "Turned off" : "Not live yet"}. Version {content.version}, {content.source === "edited" ? `edited by ${content.created_by}` : "written by AI"}.
              </p>
              <h3 className="mt-4 text-[20px] font-semibold">{content.data.headline}</h3>
              <p className="mt-2">{content.data.introduction}</p>
              <p className="mt-3">{content.data.challengesSummary}</p>
              <p className="mt-3">{content.data.whyRecommended}</p>
              <List title="Goals" items={content.data.goals} />
              <List title="Next steps" items={content.data.nextSteps} />
              <List title="Questions answered" items={content.data.faqs.map((f) => f.question)} />
              {program && !["sending", "ambiguous"].includes(message?.status ?? "") && (
                <details className="mt-5 border-t border-border pt-3">
                  <summary className="min-h-[44px] cursor-pointer py-2 font-semibold text-blue-500">Edit the page and text</summary>
                  <EditForm key={content.version} id={id} copy={content.data} ctas={CTA_LABELS} faqs={faqsFor(program).map((f) => ({ id: f.id, question: f.question, answer: f.answer }))} />
                </details>
              )}
            </section>
          )}

          {events.length > 0 && (
            <section className={CARD}>
              <h2 className={H2}>What they did on the page</h2>
              <ul className="mt-3 space-y-1.5 text-[15px]">
                {events.map((e, i) => (
                  <li key={i}><span className="inline-block w-36 text-gray-muted">{when(e.created_at)}</span>{eventLabel(e.type)}
                    {e.type === "next_step" && `: ${NEXT_STEP_OPTIONS.find((o) => o.id === e.value)?.label}`}{e.type === "faq_open" && `: ${faqById(e.value)?.question ?? e.value}`}</li>
                ))}
              </ul>
            </section>
          )}

          {analysis && (
            <section className={CARD}>
              <h2 className={H2}>From the call (staff only)</h2>
              <p className="mt-2 text-[15px] text-gray-muted">None of this section appears on the customer&rsquo;s page.</p>
              <p className="mt-3">{analysis.classificationReason}</p>
              <List title="What held them back" items={analysis.internalObjections} />
              <List title="Prices mentioned" items={analysis.quotedPrices.map((p) => `$${p.amountDollars.toLocaleString("en-US")} for ${p.forWhat}`)} />
              <List title="Their questions" items={analysis.questions} />
              <List title="Things to check" items={[...analysis.conflictingSignals, ...analysis.manualReviewReasons]} />
              <p className="mt-4 text-[15px] text-gray-muted">Confidence {Math.round((d.confidence ?? 0) * 100)}%.</p>
            </section>
          )}

          <section className={CARD}>
            <h2 className={H2}>History</h2>
            <ul className="mt-3 space-y-1.5 text-[15px]">
              {calls.map((c) => <li key={`c${c.segment_index}`}>Call {c.segment_index}: {c.duration_seconds === null ? "length unknown" : `${Math.round(c.duration_seconds / 60)} min`}, ended {when(c.ended_at)}{c.ended_at_source === "estimated" && " (estimated)"}</li>)}
              {errors.map((e, i) => <li key={`e${i}`} className={e.resolved_at ? "text-gray-muted" : "text-red-700"}>Problem while processing, {when(e.created_at)}: {e.stage}, {e.code}{e.resolved_at && " (retried)"}</li>)}
              {log.map((l, i) => <li key={`l${i}`}>{auditLabel(l.action)} by {l.actor}, {when(l.created_at)}</li>)}
            </ul>
          </section>
        </div>

        <aside className="order-1 space-y-5 lg:sticky lg:top-5 lg:order-2">
          <section className={CARD}>
            <h2 className={H2}>{statusLabel(ev.status)}</h2>
            {ev.status !== "pending_approval" && ev.review_reasons.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">{ev.review_reasons.map((r) => <li key={r}>{reasonLabel(r)}</li>)}</ul>}
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[15px]">
              <dt className="text-gray-muted">Call</dt><dd>{classificationLabel(ev.classification)}</dd>
              <dt className="text-gray-muted">Program</dt><dd>{program ? `${program.name}, ${program.priceLabel}` : "None yet"}</dd>
              <dt className="text-gray-muted">Purchase</dt><dd>{purchaseLabel(ev.purchase_status)}</dd>
              {conversions.map((c, i) => [<dt key={`t${i}`} className="text-gray-muted">Bought</dt>, <dd key={`d${i}`}>{money(c.amount_cents)}, {c.product}, {when(c.occurred_at)}</dd>])}
              <dt className="text-gray-muted">Mode</dt><dd>{ev.mode === "DRY_RUN" ? "Dry run, never sends" : ev.mode === "AUTOMATIC" ? "Automatic" : "Approval required"}</dd>
            </dl>
          </section>
          <Actions d={d} id={id} people={cfg.salespeople} />
        </aside>
      </div>
    </main>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return <div className="mt-4"><h4 className="text-[15px] font-semibold">{title}</h4><ul className="mt-1 list-disc space-y-1 pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul></div>;
}

function Actions({ d, id, people }: { d: Detail; id: string; people: Salesperson[] }) {
  const { ev, analysis, message, page } = d;
  const hidden = <input type="hidden" name="id" value={id} />;
  const stopped = ev.purchase_status === "purchased" || ev.classification === "completed_sold" || ev.classification === "do_not_contact" || analysis?.askedNotToBeContacted;
  const unsent = message && ["draft", "held", "failed", "simulated", "suppressed"].includes(message.status);
  const canApprove = !stopped && unsent && message.status !== "suppressed" && ["pending_approval", "needs_review", "approved"].includes(ev.status) && message.status !== "simulated";
  const canWrite = !stopped && analysis && (!message || unsent || message.status === "scheduled") && ev.status !== "failed";
  const customer = person(ev.customer_first_name, null);

  return (
    <section className={`${CARD} space-y-4`}>
      <h2 className={H2}>Actions</h2>
      {canApprove && (
        <ActionForm action={approveAction} label={message.dry_run ? "Approve (dry run)" : "Approve and schedule"} variant="blue"
          confirm={message.dry_run ? undefined : `Approve this text? It will go to ${customer}'s phone.`}>
          {hidden}
          {ev.purchase_status !== "none" && (
            <label className="mb-3 flex gap-3 text-[15px]"><input type="checkbox" name="confirmed" className="mt-1 h-5 w-5 flex-shrink-0" />I checked GoHighLevel and they have not bought this training.</label>
          )}
        </ActionForm>
      )}
      {ev.status === "failed" && <ActionForm action={retryAction} label="Try processing again" variant="blue">{hidden}</ActionForm>}
      {message?.status === "ambiguous" && (
        <div className="space-y-2 text-[15px]">
          <p>Look at this conversation in GoHighLevel. Is the text there?</p>
          <ActionForm action={settleAction} label="Yes, it was sent">{hidden}<input type="hidden" name="sent" value="true" /></ActionForm>
          <ActionForm action={settleAction} label="No, it was not sent">{hidden}<input type="hidden" name="sent" value="false" /></ActionForm>
        </div>
      )}
      {canWrite && (
        <ActionForm action={generateAction} label={message ? "Write a new draft" : "Write the page and text"} pendingLabel="Writing, up to a minute…"
          confirm={message ? "Replace the current draft with a new one?" : undefined}>
          {hidden}
          <label className="block text-[15px] font-semibold">Program
            <select name="programId" defaultValue={ev.program_id ?? ""} className={SELECT}><option value="">Choose the recommended program</option>{PROGRAMS.map((p) => <option key={p.id} value={p.id}>{p.name}, {p.priceLabel}</option>)}</select>
          </label>
          <label className="block text-[15px] font-semibold">Salesperson
            <select name="salespersonId" defaultValue={ev.salesperson_id ?? ""} className={SELECT}><option value="">Choose who made the call</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          </label>
        </ActionForm>
      )}
      {page?.status === "active" && <ActionForm action={revokeAction} label="Turn off their page" confirm="Turn off this page? The link will stop working.">{hidden}</ActionForm>}
      {!["suppressed", "closed"].includes(ev.status) && !["sent", "sending", "ambiguous"].includes(message?.status ?? "") && (
        <ActionForm action={suppressAction} label="Don't follow up" confirm="Cancel this follow-up? Nothing will be sent and the page will be turned off.">{hidden}</ActionForm>
      )}
      <ActionForm action={deleteAction} label="Delete this record" variant="danger" confirm="Delete everything stored about this evaluation? This cannot be undone.">{hidden}</ActionForm>
    </section>
  );
}
