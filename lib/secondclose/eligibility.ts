import type { Analysis } from "./ai/schemas";
import type { Config } from "./config";
import { programById } from "./knowledge";
import type { PurchaseStatus } from "./types";

// The eligibility decision, in one pure function. The model supplies facts.
// This decides, and when in doubt it hands over to a person.

export type Decision =
  | { outcome: "eligible" }
  | { outcome: "review"; reasons: string[] }
  | { outcome: "closed"; reasons: string[] };

// Clear outcomes that need no sales follow-up. Everything else unclear goes to review.
const CLOSES = new Set(["completed_sold", "rescheduled", "existing_customer_support", "general_inquiry"]);

export function decide(input: {
  analysis: Analysis;
  purchase: PurchaseStatus;
  durationSeconds: number | null;
  salespersonKnown: boolean;
  extraReasons: string[];
  cfg: Pick<Config, "minConfidence" | "minDurationSeconds">;
}): Decision {
  const { analysis: a, purchase, durationSeconds, cfg } = input;

  if (a.classification === "do_not_contact" || a.askedNotToBeContacted) return { outcome: "closed", reasons: ["asked_not_to_be_contacted"] };
  if (purchase === "purchased") return { outcome: "closed", reasons: ["already_purchased"] };

  const sure = a.confidence >= cfg.minConfidence && !a.conflictingSignals.length;
  if (sure && CLOSES.has(a.classification) && !input.extraReasons.length) return { outcome: "closed", reasons: [`classified_${a.classification}`] };

  const r = [...input.extraReasons];
  if (a.confidence < cfg.minConfidence) r.push("low_confidence");
  if (a.conflictingSignals.length) r.push("conflicting_signals");
  if (a.manualReviewReasons.length) r.push("flagged_by_analysis");
  // For any other kind of call, the kind is the reason. The checks below would only repeat it.
  if (a.classification !== "completed_unsold") return { outcome: "review", reasons: [...new Set([`classified_${a.classification}`, ...r])] };
  if (!a.followUpAppropriate) r.push("follow_up_may_be_unwelcome");
  if (purchase === "prior_customer") r.push("bought_training_before");
  if (purchase === "unknown" || purchase === "unchecked") r.push("purchase_status_unknown");
  if (durationSeconds === null) r.push("call_length_unknown");
  else if (durationSeconds < cfg.minDurationSeconds) r.push("call_too_short");
  if (!input.salespersonKnown) r.push("salesperson_unknown");

  const program = programById(a.recommendation?.programId);
  if (!program) r.push("no_clear_recommendation");
  else if (a.quotedPrices.length && !priceMatches(a, program.priceDollars)) r.push("quoted_price_differs_from_approved");

  return r.length ? { outcome: "review", reasons: [...new Set(r)] } : { outcome: "eligible" };
}

/**
 * The page shows the approved price. If the customer only heard other numbers
 * (an old price, or a deal), a person should look before they see a different one.
 */
function priceMatches(a: Analysis, approved: number): boolean {
  return a.quotedPrices.some((p) => Math.round(p.amountDollars) === approved);
}

export const REVIEW_LABELS: Record<string, string> = {
  asked_not_to_be_contacted: "Asked not to be contacted",
  already_purchased: "Already bought a training package",
  low_confidence: "The analysis was not confident",
  conflicting_signals: "The call had conflicting signals",
  flagged_by_analysis: "The analysis flagged something to check",
  follow_up_may_be_unwelcome: "A follow-up may be unwelcome",
  bought_training_before: "Bought training before this evaluation",
  purchase_status_unknown: "Could not confirm whether they purchased",
  call_length_unknown: "Call length is unknown",
  call_too_short: "Call was shorter than the minimum",
  salesperson_unknown: "Could not identify the salesperson",
  no_clear_recommendation: "No clear program recommendation",
  quoted_price_differs_from_approved: "Price quoted on the call differs from the approved price",
  no_matching_appointment: "No matching evaluation appointment",
  ambiguous_appointment: "More than one appointment could match",
  multiple_calls_for_appointment: "Another call came in for the same appointment",
  missing_transcript: "No transcript was available",
  partial_transcript: "The transcript looks incomplete",
  dog_name_not_in_transcript: "The dog's name could not be confirmed",
  quoted_price_not_in_transcript: "A quoted price could not be confirmed",
  recommendation_quote_not_in_transcript: "The recommendation could not be confirmed",
  possible_prompt_injection: "The call contains text aimed at an AI system",
  copy_failed_checks: "The written page did not pass the content checks",
  end_time_estimated: "The call's end time was estimated",
  classified_completed_unsold: "Completed, not sold",
  classified_completed_sold: "Sold on the call",
  classified_callback_requested: "Asked for a callback",
  classified_interrupted_evaluation: "Evaluation was interrupted",
  classified_rescheduled: "Evaluation was rescheduled",
  classified_existing_customer_support: "Existing customer support call",
  classified_general_inquiry: "General inquiry",
  classified_insufficient_information: "Not enough information to classify",
};
