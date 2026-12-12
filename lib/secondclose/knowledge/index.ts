import { GOOGLE_REVIEWS, MORE_GOOGLE_REVIEWS } from "@/lib/google-reviews";
import { TRANSFORMATION_VIDEOS } from "@/lib/member-videos";
import { posterFor } from "@/lib/video-poster";

// APPROVED KNOWLEDGE BASE: the only facts a personalized page may state.
//
// Every entry is copied from a live calik9.com page, named in `source`. The AI
// picks entries by id and never writes prices, links, FAQ answers or
// testimonials itself. To change a fact, change it here (and on the source
// page). Pages already sent pick up the change the next time they are opened.

export const CONTENT_TAGS = [
  "leash_pulling", "leash_reactivity", "dog_reactivity", "people_reactivity", "aggression", "anxiety", "fear",
  "recall", "off_leash", "jumping", "barking", "house_training", "chewing", "puppy", "obedience",
  "socialization", "resource_guarding", "multi_dog", "rescue", "service_dog",
] as const;
export type ContentTag = (typeof CONTENT_TAGS)[number];

export const PROGRAM_IDS = [
  "in_person_12", "elite_in_person_24", "vip_in_person", "vip_with_jas", "semi_private_5", "semi_private_10",
  "group_membership", "academy_elite", "academy_all_access", "academy_monthly", "self_paced",
] as const;
export type ProgramId = (typeof PROGRAM_IDS)[number];

export type Program = {
  id: ProgramId;
  name: string;
  format: "in_person" | "online";
  priceLabel: string;
  priceDollars: number;
  priceNote: string;
  description: string;
  includes: string[];
  fitNote?: string;
  enrollUrl: string;
  source: string;
};

const PLANS = "One-time payment. Payment plans available.";

export const PROGRAMS: Program[] = [
  {
    id: "in_person_12",
    name: "In-Person Dog Training Package (12 Sessions)",
    format: "in_person",
    priceLabel: "$1,497", priceDollars: 1497, priceNote: PLANS,
    description: "Hands-on training with a Certified Cali K9 Trainer at one of our facilities. Your trainer works directly with you and your dog, building obedience, socialization, and real-world skills.",
    // /in-person and /payment-plans disagree on the session mix, so only what both pages list appears here.
    includes: ["12 sessions in total", "Semi-private sessions", "4 group classes", "4 group Zoom classes", "Urban agility"],
    fitNote: "For dogs with no aggression or anxiety issues",
    enrollUrl: "/in-person", source: "/in-person, /payment-plans",
  },
  {
    id: "elite_in_person_24",
    name: "Elite In-Person Dog Training Package (24 Sessions)",
    format: "in_person",
    priceLabel: "$2,497", priceDollars: 2497, priceNote: PLANS,
    description: "Elite combines every way we train into one 24-session program. Private sessions build the foundation one-on-one with your trainer, semi-private sessions add focus around other dogs and people, and group classes in person and on Zoom keep your dog practicing around real distractions.",
    includes: ["2 private training sessions", "6 semi-private sessions", "8 group classes", "8 group Zoom classes", "Obedience and socialization", "Behavior modification", "Problem solving techniques"],
    enrollUrl: "/elite-in-person", source: "/elite-in-person",
  },
  {
    id: "vip_in_person",
    name: "VIP Dog Training",
    format: "in_person",
    priceLabel: "$5,997", priceDollars: 5997, priceNote: PLANS,
    description: "One-on-one, fully personalized training tailored to your dog's needs, lifestyle, and goals, with flexible scheduling and premium support.",
    includes: ["10 VIP sessions", "Dog Training Starter Kit", "1 year of group classes", "1 year of group Zoom classes", "Obedience, socialization and agility", "Behavior modification", "Problem solving techniques"],
    enrollUrl: "/in-person", source: "/in-person, /payment-plans",
  },
  {
    id: "vip_with_jas",
    name: "VIP Dog Training With Jas Leverette",
    format: "in_person",
    priceLabel: "$4,997", priceDollars: 4997, priceNote: "One-time payment. Limited availability.",
    description: "For people who want to work directly with Jas Leverette, founder of Cali K9 and host of Netflix's Canine Intervention. Jas comes to you, with a plan built for your situation.",
    includes: ["1-on-1 kickstarter call with Jas", "Five 2-hour private home sessions", "1 year of unlimited weekly group Zoom sessions", "1 year of monthly live Q&A calls with Jas", "Full online training course access", "Session video recaps"],
    enrollUrl: "/vip-with-jas", source: "/vip-with-jas",
  },
  {
    id: "semi_private_5",
    name: "Semi-Private Training (5 Sessions)",
    format: "in_person",
    priceLabel: "$727", priceDollars: 727, priceNote: "Payment plans available.",
    description: "In-person sessions with 2 to 3 dogs, led by a Certified Cali K9 Trainer who tailors the work to your dog while building real-world skills alongside other dogs.",
    includes: ["5 semi-private training sessions", "2 to 3 dogs per session (max)", "Certified Cali K9 trainer", "Custom training focus per session", "Scheduling flexibility"],
    fitNote: "Not suitable for dogs with active dog-to-dog aggression",
    enrollUrl: "/semi-private", source: "/semi-private",
  },
  {
    id: "semi_private_10",
    name: "Semi-Private Training (10 Sessions)",
    format: "in_person",
    priceLabel: "$1,197", priceDollars: 1197, priceNote: "Payment plans available.",
    description: "In-person sessions with 2 to 3 dogs, led by a Certified Cali K9 Trainer who tailors the work to your dog while building real-world skills alongside other dogs.",
    includes: ["10 semi-private training sessions", "2 to 3 dogs per session (max)", "Custom training focus per session", "Priority scheduling", "Email support between sessions"],
    fitNote: "Not suitable for dogs with active dog-to-dog aggression",
    enrollUrl: "/semi-private", source: "/semi-private",
  },
  {
    id: "group_membership",
    name: "In-Person Group Membership",
    format: "in_person",
    priceLabel: "$197/month", priceDollars: 197, priceNote: "Monthly subscription.",
    description: "A monthly subscription with access to any and all group classes during the month. Attend as often as you'd like while your subscription is active.",
    includes: ["Unlimited in-person group sessions", "Certified Cali K9 trainer every session", "Structured monthly curriculum", "Community app access and training resources"],
    enrollUrl: "/group-class", source: "/group-class",
  },
  {
    id: "academy_elite",
    name: "Cali K9 Academy Elite",
    format: "online",
    priceLabel: "$997", priceDollars: 997, priceNote: "One-time payment, not a subscription. Payment plans available.",
    description: "The full Cali K9 5 Pillar, 50-Step System online, with 6 months of Academy access and 4 Train With Jas coaching sessions for feedback, troubleshooting and accountability.",
    includes: ["6 months of Academy access", "4 Train With Jas coaching sessions", "Complete 50-Step Roadmap, all 8 modules", "Full training video library", "Troubleshooting, video review and feedback", "Certificate of Completion"],
    enrollUrl: "/elite", source: "/elite, /payment-plans",
  },
  {
    id: "academy_all_access",
    name: "Cali K9 All Access",
    format: "online",
    priceLabel: "$1,997", priceDollars: 1997, priceNote: "One-time payment, not a subscription. Payment plans available.",
    description: "Lifetime access to the Cali K9 Academy for every dog you'll ever own, plus six months of VIP coaching.",
    includes: ["Lifetime Cali K9 Academy", "Six months of unlimited Train With Jas sessions", "Six months of unlimited Academy training sessions", "Six months of VIP coaching and WhatsApp access", "Priority video feedback", "Advanced workshops", "Lifetime All Access community"],
    enrollUrl: "/all-access", source: "/all-access, /payment-plans",
  },
  {
    id: "academy_monthly",
    name: "Cali K9 Academy",
    format: "online",
    priceLabel: "$97/month", priceDollars: 97, priceNote: "Cancel anytime, no long-term contract.",
    description: "The complete system online, with live training every week: a step-by-step roadmap, the video library, and live sessions with Jas and his trainers.",
    includes: ["Complete 50-Step Roadmap, all 8 modules", "Full training video library", "Live training with Jas every Saturday", "Trainer-led live session every Wednesday", "Progress tracker and personalized training path", "Private member community"],
    enrollUrl: "/academy", source: "/self-paced-dog-training",
  },
  {
    id: "self_paced",
    name: "Cali K9 Self-Paced Dog Training System",
    format: "online",
    priceLabel: "$27/month", priceDollars: 27, priceNote: "Monthly subscription.",
    description: "Train your dog at home, on your own schedule, with the video training system from Jas Leverette. Obedience, socialization, and problem solving, one video at a time.",
    includes: ["3 obedience, socialization and behavior courses", "100 problem solving technique videos", "3 bonus mastery courses: socialization, heeling, recall", "Watch anytime, as often as you like"],
    enrollUrl: "/self-paced-dog-training", source: "/self-paced-dog-training",
  },
];

export const programById = (id: string | null | undefined): Program | null => PROGRAMS.find((p) => p.id === id) ?? null;

export const LOCATIONS = ["San Jose, CA", "North Hollywood, CA", "Brooklyn, NY", "Miami, FL"];

export const CONTACT = { phoneDisplay: "(510) 890-0298", phoneHref: "tel:+15108900298", source: "/contact-us" };

// ---------- FAQ: answers appear word for word ----------

export type Faq = { id: string; question: string; answer: string; formats: ("in_person" | "online")[]; source: string };

export const FAQS: Faq[] = [
  { id: "locations", question: "Where does in-person training take place?", answer: "At our facilities in San Jose, CA, North Hollywood, CA, Brooklyn, NY, and Miami, FL.", formats: ["in_person"], source: "/in-person" },
  { id: "payment_plans", question: "Can I pay over time?", answer: "Yes. Affirm, Klarna, and in-house payment plans are available. You choose your plan at checkout.", formats: ["in_person", "online"], source: "/in-person, /payment-plans" },
  { id: "handler_attends", question: "Do I need to be there for the sessions?", answer: "Yes. The handler must attend all sessions. Your trainer works directly with you and your dog, giving real-time feedback so you learn the techniques too.", formats: ["in_person"], source: "/in-person" },
  { id: "requirements", question: "What does my dog need before starting?", answer: "All vaccinations must be current. Your dog must not be in heat and must have no active injury at the time of sessions.", formats: ["in_person"], source: "/in-person" },
  { id: "method", question: "What training method do you use?", answer: "The Cali K9 Method is motivation-based: it reinforces the behaviors you want and effectively redirects the ones you don't.", formats: ["in_person", "online"], source: "/in-person" },
  { id: "results_vary", question: "How quickly will we see results?", answer: "Results vary depending on the dog's history, breed, age, and the handler's consistency with training between sessions.", formats: ["in_person", "online"], source: "/in-person" },
  { id: "after_program", question: "What happens after the package ends?", answer: "You can continue with additional sessions, upgrade to a higher-tier package, or move into our online program for ongoing support and accountability.", formats: ["in_person"], source: "/in-person" },
  { id: "reschedule", question: "What if I need to reschedule a session?", answer: "You may reschedule a session up to twice per program without penalty, as long as you give at least 48 hours notice.", formats: ["in_person"], source: "/company-policies" },
  { id: "elite_vs_academy", question: "What's the difference between Academy and Elite?", answer: "Both run on the same Cali K9 5 Pillar, 50-Step System. Academy is monthly access to the roadmap. Elite adds 6 months of Academy access plus 4 Train With Jas sessions for live coaching, video review, feedback, and roadmap adjustments.", formats: ["online"], source: "/elite" },
  { id: "elite_subscription", question: "Is Elite a subscription?", answer: "No. Elite is a one-time payment that includes 6 months of Academy access, not a recurring charge.", formats: ["online"], source: "/elite" },
  { id: "refunds", question: "What is your refund policy?", answer: "All sales are final. Cali K9 does not offer refunds, so please ask us anything you need to before you enroll.", formats: ["in_person", "online"], source: "/in-person, /refund-policy" },
];

export const faqById = (id: string): Faq | null => FAQS.find((f) => f.id === id) ?? null;
export const faqsFor = (p: Program): Faq[] => FAQS.filter((f) => f.formats.includes(p.format) && (!f.id.startsWith("elite_") || p.id === "academy_elite"));

// ---------- Media ----------

type MediaBase = { id: string; tags: ContentTag[]; breeds: string[]; formats: ("in_person" | "online")[]; source: string };
export type VideoMedia = MediaBase & { kind: "before_after" | "testimonial_video"; title: string; before?: string; after?: string; src: string; poster?: string };
export type ReviewMedia = MediaBase & { kind: "review"; name: string; place?: string; text: string };
export type Media = VideoMedia | ReviewMedia;

const CDN = "https://assets.cdn.filesafe.space/9RVPGbjB6dCgPVsRbKEE/media";
const BOTH: MediaBase["formats"] = ["in_person", "online"];

const video = (m: Omit<VideoMedia, "poster">): VideoMedia => ({ ...m, poster: posterFor(m.src) });
const [JAX, PRINCE, ZARA] = TRANSFORMATION_VIDEOS;

const VIDEOS: VideoMedia[] = [
  video({ id: "ba_max_boxer", kind: "before_after", title: "Max the Boxer", before: "Reactive", after: "Calm", src: `${CDN}/6a9703d4d47ab15319050db5.mp4`, tags: ["leash_reactivity", "dog_reactivity"], breeds: ["boxer"], formats: BOTH, source: "components/ProofSections.tsx" }),
  video({ id: "ba_leash", kind: "before_after", title: "Leash Transformation", before: "Pulling", after: "Loose Leash", src: `${CDN}/6a97042bef6af944f0f9a708.mp4`, tags: ["leash_pulling", "obedience"], breeds: [], formats: BOTH, source: "components/ProofSections.tsx" }),
  video({ id: "ba_aggression", kind: "before_after", title: "Aggression Transformation", before: "Aggressive", after: "Calm & Under Control", src: `${CDN}/6ab1b3dc966c1acf6d4aa920.mp4`, tags: ["aggression"], breeds: [], formats: BOTH, source: "components/ProofSections.tsx" }),
  video({ id: "tv_sam_jax", kind: "before_after", title: JAX.name, before: "Reactive", after: "Calm", src: JAX.src, tags: ["leash_reactivity", "dog_reactivity", "people_reactivity"], breeds: [], formats: ["online"], source: "lib/member-videos.ts" }),
  video({ id: "tv_jen_prince", kind: "before_after", title: PRINCE.name, before: "No Control", after: "Reliable Obedience", src: PRINCE.src, tags: ["obedience", "jumping"], breeds: [], formats: ["online"], source: "lib/member-videos.ts" }),
  video({ id: "tv_rachel_zara", kind: "before_after", title: ZARA.name, before: "Poor Recall", after: "Off-Leash Reliability", src: ZARA.src, tags: ["recall", "off_leash"], breeds: [], formats: ["online"], source: "lib/member-videos.ts" }),
];

// Tags describe what each reviewer actually says. The quotes live in lib/google-reviews.ts.
const REVIEW_TAGS: Record<string, { tags: ContentTag[]; breeds: string[] }> = {
  "Kelsy H.": { tags: ["dog_reactivity", "people_reactivity", "leash_reactivity", "aggression", "rescue"], breeds: ["german shepherd", "malinois"] },
  "Hanna K.": { tags: ["leash_pulling", "multi_dog", "obedience"], breeds: [] },
  "Debra S.": { tags: ["socialization", "obedience"], breeds: ["malinois"] },
  "David M.": { tags: ["obedience"], breeds: [] },
  "Althea R.": { tags: ["obedience"], breeds: ["malinois", "german shepherd", "pit bull", "mastiff", "staffordshire"] },
  "Manish R.": { tags: ["obedience", "multi_dog"], breeds: ["pit bull"] },
  "Antonio C.": { tags: ["leash_pulling", "leash_reactivity", "dog_reactivity"], breeds: [] },
  "Adrián": { tags: ["obedience"], breeds: [] },
};

const REVIEWS: ReviewMedia[] = [...GOOGLE_REVIEWS, ...MORE_GOOGLE_REVIEWS]
  .filter((r) => REVIEW_TAGS[r.name])
  .map((r) => ({
    id: `rv_${r.name.normalize("NFD").toLowerCase().replace(/[^a-z]+/g, "_").replace(/_$/, "")}`,
    kind: "review", ...r, ...REVIEW_TAGS[r.name], formats: ["in_person"], source: "lib/google-reviews.ts",
  }));

export const MEDIA: Media[] = [...VIDEOS, ...REVIEWS];
export const mediaById = (id: string): Media | null => MEDIA.find((m) => m.id === id) ?? null;

/** Media that fits this dog, best match first. Nothing relevant means an empty list, and the page drops the section. */
export function relevantMedia(available: Media[], program: Program, tags: ContentTag[], breeds: string[]): { video: VideoMedia | null; reviews: ReviewMedia[] } {
  const b = breeds.map((x) => x.toLowerCase()).join(" ");
  const scored = available
    .filter((m) => m.formats.includes(program.format))
    .map((m) => ({ m, score: m.tags.filter((t) => tags.includes(t)).length * 2 + (m.breeds.some((x) => b.includes(x)) ? 1 : 0) }))
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score);
  const isVideo = (m: Media): m is VideoMedia => m.kind !== "review";
  const isReview = (m: Media): m is ReviewMedia => m.kind === "review";
  return {
    // A video has to show the same challenge. Sharing a breed is not enough.
    video: scored.filter((x) => x.score >= 2).map((x) => x.m).find(isVideo) ?? null,
    reviews: scored.map((x) => x.m).filter(isReview).slice(0, 2),
  };
}
