import { CTA_LABELS, type Copy } from "./ai/schemas";
import { hashToken, TOKEN_PATTERN } from "./crypto";
import type { Db } from "./db";
import { CONTACT, faqById, LOCATIONS, programById, relevantMedia, type ContentTag, type Media, type ReviewMedia, type VideoMedia } from "./knowledge";
import type { EngagementType } from "./types";
import { ENGAGEMENT_TYPES, NEXT_STEP_OPTIONS } from "./types";

// The public page. Everything here can be seen by whoever holds the link, so
// the view is built field by field. It never includes ids, the analysis,
// objections, scores or call details.

export type PlanView = {
  dogName: string | null;
  salespersonName: string | null;
  headline: string;
  introduction: string;
  goals: string[];
  challengesSummary: string;
  whyRecommended: string;
  nextSteps: string[];
  program: { name: string; inPerson: boolean; priceLabel: string; priceNote: string; description: string; includes: string[]; fitNote: string | null };
  faqs: { id: string; question: string; answer: string }[];
  video: Pick<VideoMedia, "title" | "before" | "after" | "src" | "poster"> | null;
  reviews: Pick<ReviewMedia, "name" | "place" | "text">[];
  locations: string[];
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
  phone: { display: string; href: string };
};

export function buildPlanView(input: {
  copy: Copy; programId: string | null; dogName: string | null; salespersonName: string | null;
  tags: ContentTag[]; breeds: string[]; media: Media[];
}): PlanView | null {
  const p = programById(input.programId);
  if (!p) return null;
  const { copy } = input;
  const { video, reviews } = relevantMedia(input.media, p, input.tags, input.breeds);
  return {
    dogName: input.dogName,
    salespersonName: input.salespersonName,
    headline: copy.headline,
    introduction: copy.introduction,
    goals: copy.goals,
    challengesSummary: copy.challengesSummary,
    whyRecommended: copy.whyRecommended,
    nextSteps: copy.nextSteps,
    program: {
      name: p.name, inPerson: p.format === "in_person", priceLabel: p.priceLabel, priceNote: p.priceNote,
      description: p.description, includes: p.includes, fitNote: p.fitNote ?? null,
    },
    faqs: copy.faqs.flatMap((f) => {
      const approved = faqById(f.faqId);
      return approved ? [{ id: approved.id, question: f.question, answer: approved.answer }] : [];
    }),
    video: video && { title: video.title, before: video.before, after: video.after, src: video.src, poster: video.poster },
    reviews: reviews.map((r) => ({ name: r.name, place: r.place, text: r.text })),
    locations: p.format === "in_person" ? LOCATIONS : [],
    primaryCta: { label: CTA_LABELS[copy.primaryCta], href: p.enrollUrl },
    secondaryCta: copy.secondaryCta === "call_us"
      ? { label: CTA_LABELS.call_us, href: CONTACT.phoneHref }
      : { label: CTA_LABELS.ask_a_question, href: "/contact-us" },
    phone: { display: CONTACT.phoneDisplay, href: CONTACT.phoneHref },
  };
}

type PageRow = {
  page_id: string; status: string; expires_at: Date; copy: Copy; program_id: string | null; dog_name: string | null;
  salesperson_name: string | null; tags: ContentTag[] | null; dogs: { breed: string | null }[] | null;
};

const SELECT = `
  select p.id as page_id, p.status, p.expires_at, c.data as copy, e.program_id, e.dog_name, e.salesperson_name,
    (select a.data->'contentTags' from secondclose.analyses a where a.evaluation_id = e.id order by a.version desc limit 1) as tags,
    (select a.data->'dogs' from secondclose.analyses a where a.evaluation_id = e.id order by a.version desc limit 1) as dogs
  from secondclose.pages p
  join secondclose.generated_content c on c.id = p.content_id
  join secondclose.evaluations e on e.id = p.evaluation_id`;

export async function activeMedia(db: Db): Promise<Media[]> {
  return (await db.query<{ data: Media }>("select data from secondclose.approved_media where active order by id")).map((r) => r.data);
}

async function toView(db: Db, r: PageRow): Promise<PlanView | null> {
  return buildPlanView({
    copy: r.copy, programId: r.program_id, dogName: r.dog_name, salespersonName: r.salesperson_name,
    tags: r.tags ?? [], breeds: (r.dogs ?? []).map((d) => d.breed ?? "").filter(Boolean), media: await activeMedia(db),
  });
}

export type PlanLookup = { kind: "ok"; view: PlanView } | { kind: "missing" } | { kind: "expired" };

export async function lookupPlan(db: Db, token: string, now: Date): Promise<PlanLookup> {
  if (!TOKEN_PATTERN.test(token)) return { kind: "missing" };
  const [r] = await db.query<PageRow>(`${SELECT} where p.token_hash = $1`, [hashToken(token)]);
  if (!r || r.status === "draft") return { kind: "missing" };
  if (r.status === "revoked" || new Date(r.expires_at) <= now) return { kind: "expired" };
  const view = await toView(db, r);
  return view ? { kind: "ok", view } : { kind: "missing" };
}

/** The same page for signed-in staff, whatever its status. */
export async function previewPlan(db: Db, evaluationId: string): Promise<PlanView | null> {
  const [r] = await db.query<PageRow>(`${SELECT} where p.evaluation_id = $1`, [evaluationId]);
  return r ? toView(db, r) : null;
}

const MAX_EVENTS_PER_PAGE = 300;
const SESSION = /^[A-Za-z0-9-]{8,64}$/;

/** Record one interaction. Repeats within a visit count once. */
export async function recordEngagement(db: Db, input: { token: unknown; session: unknown; type: unknown; value: unknown }, now: Date): Promise<boolean> {
  const { token, session, type } = input;
  const value = typeof input.value === "string" ? input.value : "";
  if (typeof token !== "string" || !TOKEN_PATTERN.test(token)) return false;
  if (typeof session !== "string" || !SESSION.test(session)) return false;
  if (!ENGAGEMENT_TYPES.includes(type as EngagementType)) return false;
  if (type === "next_step" ? !NEXT_STEP_OPTIONS.some((o) => o.id === value) : type === "faq_open" ? !faqById(value) : value !== "") return false;
  const rows = await db.query(
    `insert into secondclose.engagement_events (page_id, session_id, type, value, created_at)
     select p.id, $2, $3, $4, $5 from secondclose.pages p
     where p.token_hash = $1 and p.status = 'active' and p.expires_at > $5
       and (select count(*) from secondclose.engagement_events x where x.page_id = p.id) < $6
     on conflict do nothing returning id`,
    [hashToken(token), session, type, value, now.toISOString(), MAX_EVENTS_PER_PAGE]);
  return rows.length > 0;
}
