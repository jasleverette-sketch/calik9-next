import Link from "next/link";
import ActionForm from "@/components/secondclose/ActionForm";
import { listEvaluations, overview, type ListRow } from "@/lib/secondclose/admin";
import { staffName } from "@/lib/secondclose/auth";
import { getConfig, isDemo, missingConfig } from "@/lib/secondclose/config";
import { getDb } from "@/lib/secondclose/db";
import { programById } from "@/lib/secondclose/knowledge";
import { classificationLabel, messageLabel, money, person, purchaseLabel, reasonLabel, statusLabel, when } from "@/lib/secondclose/labels";
import { NEXT_STEP_OPTIONS } from "@/lib/secondclose/types";
import { outboundAction, retryCallAction } from "./actions";

const MODES = {
  DRY_RUN: "Dry run. Pages and texts are drafted, and nothing is ever sent.",
  APPROVAL_REQUIRED: "Approval required. Each text waits for someone to approve it.",
  AUTOMATIC: "Automatic. Eligible texts go out on their own after every check passes.",
};

const GROUPS: { title: string; match: (r: ListRow) => boolean; empty?: string }[] = [
  { title: "Ready to approve", match: (r) => r.status === "pending_approval", empty: "Nothing is waiting for approval." },
  { title: "Needs attention", match: (r) => r.status === "needs_review" || r.status === "failed" || (r.status === "approved" && ["held", "failed", "ambiguous"].includes(r.message_status ?? "")) },
  { title: "In progress", match: (r) => ["received", "processing"].includes(r.status) || (r.status === "approved" && ["scheduled", "sending"].includes(r.message_status ?? "")) },
  { title: "Followed up", match: (r) => ["sent", "simulated"].includes(r.message_status ?? "") },
  { title: "No follow-up", match: () => true },
];

export default async function Page() {
  if (!(await staffName())) return null;
  const missing = missingConfig();
  if (missing.includes("SECONDCLOSE_DATABASE_URL")) return <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6"><Missing names={missing} /></main>;

  const db = await getDb();
  const [rows, info] = await Promise.all([listEvaluations(db), overview(db)]);
  const mode = isDemo() ? "DRY_RUN" : getConfig().mode;
  const left = new Set(rows);
  const groups = GROUPS.map((g) => {
    const items = [...left].filter(g.match);
    items.forEach((r) => left.delete(r));
    return { ...g, items };
  });
  const revenue = rows.reduce((s, r) => s + r.revenue_cents, 0);

  return (
    <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6">
      <h1 className="text-[26px] font-semibold">Evaluation follow-ups</h1>
      <div className="mt-4 flex flex-col gap-4 rounded-lg border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold">Texting is {info.outbound ? "on" : "off"}</p>
          <p className="text-[15px] text-gray-muted">{MODES[mode]}</p>
        </div>
        <ActionForm action={outboundAction} label={info.outbound ? "Turn off all texting" : "Turn on texting"} variant={info.outbound ? "danger" : "outline"} className="sm:w-56"
          confirm={info.outbound ? undefined : "Turn on texting? Approved messages can go out to customers, depending on the mode."}>
          <input type="hidden" name="enabled" value={String(!info.outbound)} />
        </ActionForm>
      </div>
      {missing.length > 0 && <div className="mt-4"><Missing names={missing} /></div>}

      {groups.map((g) => (g.items.length || g.empty ? (
        <section key={g.title} className="mt-8">
          <h2 className="text-[19px] font-semibold">{g.title}{g.items.length > 0 && <span className="ml-2 font-normal text-gray-muted">{g.items.length}</span>}</h2>
          {g.items.length ? <Rows rows={g.items} /> : <p className="mt-2 text-gray-muted">{g.empty}</p>}
        </section>
      ) : null))}

      {info.failedCalls.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[19px] font-semibold">Calls that could not be matched</h2>
          <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-white">
            {info.failedCalls.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <span>{when(c.created_at)} <span className="text-gray-muted">({c.code ?? "unknown error"})</span></span>
                <ActionForm action={retryCallAction} label="Try again" className="w-32"><input type="hidden" name="id" value={c.id} /></ActionForm>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-8 text-[15px] text-gray-muted">
        {revenue > 0 && `Training bought after these evaluations, according to GoHighLevel payments: ${money(revenue)}. `}Times are Pacific. Records are deleted automatically.
      </p>

      {info.shapes.length > 0 && (
        <details className="mt-6">
          <summary className="min-h-[44px] cursor-pointer py-2 font-semibold">Recent webhook fields (names and types only)</summary>
          {info.shapes.map((s) => (
            <div key={s.id} className="mt-3">
              <p className="text-[15px]">{when(s.created_at)}: {s.accepted ? "accepted" : `rejected, ${s.reason}`}</p>
              <pre className="mt-1 overflow-x-auto rounded-md border border-border bg-white p-3 text-[13px]">{JSON.stringify(s.shape, null, 2)}</pre>
            </div>
          ))}
        </details>
      )}
    </main>
  );
}

function Missing({ names }: { names: string[] }) {
  return (
    <div className="rounded-lg border border-amber-400 bg-white p-4">
      <p className="font-semibold">Still needed before this can run</p>
      <p className="mt-1 text-[15px]">Add these in Vercel: {names.map((n, i) => <span key={n}>{i > 0 && ", "}<code>{n}</code></span>)}</p>
    </div>
  );
}

function Rows({ rows }: { rows: ListRow[] }) {
  return (
    <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-white">
      {rows.map((r) => {
        const next = NEXT_STEP_OPTIONS.find((o) => o.id === r.next_step)?.label;
        const activity = [r.views && `${r.views} ${r.views === 1 ? "visit" : "visits"}`, r.cta_clicks && `${r.cta_clicks} button ${r.cta_clicks === 1 ? "click" : "clicks"}`, next && `“${next}”`].filter(Boolean).join(", ");
        const why = r.status === "pending_approval" ? "" : r.review_reasons.map(reasonLabel).join(". ");
        return (
          <li key={r.id}>
            <Link href={`/secondclose/${r.id}`} prefetch={false} className="grid gap-x-6 gap-y-1 p-4 hover:bg-blue-50 md:grid-cols-[1.3fr_1.3fr_1.4fr]">
              <span>
                <span className="block font-semibold">{person(r.customer_first_name, r.customer_last_initial)}{r.dog_name && <span className="font-normal"> and {r.dog_name}</span>}</span>
                <span className="block text-[15px] text-gray-muted">{when(r.at)}{r.salesperson_name && ` with ${r.salesperson_name}`}</span>
              </span>
              <span className="text-[15px]">
                <span className="block">{classificationLabel(r.classification)}</span>
                <span className="block text-gray-muted">{programById(r.program_id)?.name ?? "No program yet"}</span>
              </span>
              <span className="text-[15px]">
                <span className="block font-semibold">{r.status === "approved" ? messageLabel(r.message_status) : statusLabel(r.status)}{r.provider_status && `, ${r.provider_status}`}</span>
                {why && <span className="block text-gray-muted">{why}</span>}
                {activity && <span className="block">{activity}</span>}
                <span className="block text-gray-muted">{purchaseLabel(r.purchase_status)}{r.revenue_cents > 0 && `, ${money(r.revenue_cents)}`}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
