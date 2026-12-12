// Shared names. Values here match the check constraints in db/migrations.

export const CLASSIFICATIONS = [
  "completed_unsold", "completed_sold", "callback_requested", "interrupted_evaluation", "rescheduled",
  "existing_customer_support", "general_inquiry", "do_not_contact", "insufficient_information",
] as const;
export type Classification = (typeof CLASSIFICATIONS)[number];

export const EVALUATION_STATUSES = [
  "received", "processing", "needs_review", "pending_approval", "approved", "closed", "suppressed", "failed",
] as const;
export type EvaluationStatus = (typeof EVALUATION_STATUSES)[number];

export const MESSAGE_STATUSES = [
  "draft", "scheduled", "sending", "sent", "ambiguous", "failed", "held", "suppressed", "simulated",
] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];

export type PurchaseStatus = "unchecked" | "none" | "purchased" | "prior_customer" | "unknown";

export const ENGAGEMENT_TYPES = [
  "page_view", "primary_cta", "secondary_cta", "video_play", "faq_open", "next_step",
] as const;
export type EngagementType = (typeof ENGAGEMENT_TYPES)[number];

export const NEXT_STEP_OPTIONS = [
  { id: "ready", label: "I'm ready to get started" },
  { id: "talk_to_trainer", label: "I'd like to speak with my trainer" },
  { id: "pricing_question", label: "I have a question about pricing" },
  { id: "share_with_partner", label: "I want to share this with my partner" },
  { id: "need_time", label: "I need more time" },
] as const;
export type NextStepId = (typeof NEXT_STEP_OPTIONS)[number]["id"];
