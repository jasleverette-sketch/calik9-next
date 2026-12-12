"use client";

import { useState } from "react";
import { editAction } from "@/app/secondclose/actions";
import type { Copy } from "@/lib/secondclose/ai/schemas";
import ActionForm from "./ActionForm";

const FIELD = "mt-1 block w-full rounded-md border border-blue-100 bg-white px-3 py-2.5 text-[16px] font-normal outline-none focus:border-blue-500";

function Text({ name, label, value, rows, hint }: { name: string; label: string; value: string; rows: number; hint?: string }) {
  return (
    <label className="block text-[15px] font-semibold">{label}{hint && <span className="font-normal text-gray-muted"> ({hint})</span>}
      <textarea name={name} defaultValue={value} rows={rows} required className={FIELD} />
    </label>
  );
}

export default function EditForm({ id, copy, faqs, ctas }: {
  id: string; copy: Copy; faqs: { id: string; question: string; answer: string }[]; ctas: Record<string, string>;
}) {
  const [chosen, setChosen] = useState(() => new Set(copy.faqs.map((f) => f.faqId)));
  const asked = new Map(copy.faqs.map((f) => [f.faqId, f.question]));
  // Their current order first, then the rest.
  const ordered = [...copy.faqs.flatMap((c) => faqs.filter((f) => f.id === c.faqId)), ...faqs.filter((f) => !asked.has(f.id))];
  const pick = (name: "primaryCta" | "secondaryCta", label: string, options: string[]) => (
    <label className="block text-[15px] font-semibold">{label}
      <select name={name} defaultValue={copy[name]} className={FIELD}>{options.map((o) => <option key={o} value={o}>{ctas[o]}</option>)}</select>
    </label>
  );
  return (
    <ActionForm action={editAction} label="Save changes" variant="blue" className="mt-2 space-y-4">
      <input type="hidden" name="id" value={id} />
      <p className="text-[15px] text-gray-muted">Prices, program details and answers come from the approved list, so leave them out here. A saved draft needs approving again.</p>
      <Text name="sms" label="Text message" hint="keep {{personalized_link}}" value={copy.sms} rows={4} />
      <Text name="headline" label="Headline" value={copy.headline} rows={2} />
      <Text name="introduction" label="Introduction" value={copy.introduction} rows={4} />
      <Text name="goals" label="Goals" hint="one per line" value={copy.goals.join("\n")} rows={4} />
      <Text name="challengesSummary" label="Where things are now" value={copy.challengesSummary} rows={4} />
      <Text name="whyRecommended" label="Why this plan" value={copy.whyRecommended} rows={4} />
      <Text name="nextSteps" label="Next steps" hint="one per line" value={copy.nextSteps.join("\n")} rows={3} />
      <fieldset>
        <legend className="text-[15px] font-semibold">Questions to answer</legend>
        {ordered.map((f) => (
          <div key={f.id} className="mt-3">
            <label className="flex items-start gap-3 text-[15px]">
              <input type="checkbox" name="faqId" value={f.id} checked={chosen.has(f.id)} className="mt-1 h-5 w-5 flex-shrink-0"
                onChange={(e) => setChosen((s) => { const n = new Set(s); if (e.target.checked) n.add(f.id); else n.delete(f.id); return n; })} />
              <span><span className="font-semibold">{f.question}</span> <span className="text-gray-muted">{f.answer}</span></span>
            </label>
            {chosen.has(f.id) && <input name={`faq:${f.id}`} defaultValue={asked.get(f.id) ?? f.question} aria-label={`How to ask: ${f.question}`} className={`${FIELD} ml-8 !w-[calc(100%-2rem)]`} />}
          </div>
        ))}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        {pick("primaryCta", "Main button", ["start_training", "see_program", "save_my_spot"])}
        {pick("secondaryCta", "Second button", ["call_us", "ask_a_question"])}
      </div>
    </ActionForm>
  );
}
