import { REVIEW_LABELS } from "./eligibility";

// Plain words for stored codes, for the dashboard.

const STATUS: Record<string, string> = {
  received: "Processing", processing: "Processing", needs_review: "Needs review", pending_approval: "Ready to approve",
  approved: "Approved", closed: "No follow-up needed", suppressed: "Suppressed", failed: "Processing failed",
};
const MESSAGE: Record<string, string> = {
  draft: "Not approved yet", scheduled: "Scheduled", sending: "Sending", sent: "Sent", ambiguous: "Unclear, checking",
  failed: "Not sent", held: "On hold", suppressed: "Will not send", simulated: "Dry run finished, nothing sent",
};
const REASONS: Record<string, string> = {
  dry_run: "Dry run", sms_opt_out: "They opted out of texts", no_phone_number: "No phone number", suppressed_by_tag: "Blocked by a tag in GoHighLevel",
  too_long_after_call: "Too much time has passed since the call", recent_follow_up: "They already got a follow-up recently", outbound_disabled: "Texting is turned off",
  not_a_test_contact: "Only test contacts can be texted outside the live site", page_unavailable: "The page is off or expired", evaluation_not_approved: "Not approved",
  message_has_no_link: "The text has no page link", no_allowed_hours: "No allowed texting hours", checks_failed: "The checks before sending kept failing",
  could_not_verify: "Could not confirm whether it was sent", not_found_after_attempts: "GoHighLevel has no record of it", confirmed_not_sent: "Confirmed not sent",
  suppressed_by_staff: "Suppressed by staff", rate_limited: "Waiting to try again", deleted: "Deleted",
};
const PURCHASE: Record<string, string> = {
  unchecked: "Not checked", none: "No training purchase", purchased: "Bought training", prior_customer: "Bought training before the call", unknown: "Unclear, check GoHighLevel",
};
const EVENTS: Record<string, string> = {
  page_view: "Opened the page", primary_cta: "Clicked the enroll button", secondary_cta: "Clicked the contact button", video_play: "Played the video",
  faq_open: "Opened a question", next_step: "Chose a next step",
};

const words = (code: string) => code.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const from = (map: Record<string, string>) => (code: string | null | undefined) => (code ? (map[code] ?? words(code)) : "");

export const statusLabel = from(STATUS);
export const messageLabel = from(MESSAGE);
export const purchaseLabel = from(PURCHASE);
export const eventLabel = from(EVENTS);
export const reasonLabel = (code: string | null | undefined) =>
  !code ? "" : REASONS[code] ?? REVIEW_LABELS[code] ?? (code.startsWith("rejected_") ? `GoHighLevel refused it (${code.slice(9)})` : words(code));
export const classificationLabel = (code: string | null) => (code ? REVIEW_LABELS[`classified_${code}`] ?? words(code) : "Not classified");
export const auditLabel = words;

export const when = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleString("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
export const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(cents / 100);
export const person = (first: string | null, initial: string | null) => (first ? `${first}${initial ? ` ${initial}.` : ""}` : "Name unknown");
