import { z } from "zod";
import { CONTENT_TAGS, PROGRAM_IDS } from "../knowledge";
import { CLASSIFICATIONS } from "../types";

export const ANALYSIS_SCHEMA_VERSION = "analysis-1";
export const COPY_SCHEMA_VERSION = "copy-1";

// INTERNAL. Never sent to a browser and never passed whole to the copywriter.
export const AnalysisSchema = z.object({
  classification: z.enum(CLASSIFICATIONS),
  confidence: z.number().describe("0 to 1"),
  classificationReason: z.string(),
  conflictingSignals: z.array(z.string()).describe("Anything in the call that points to a different classification"),
  customerFirstName: z.string().nullable(),
  dogs: z.array(z.object({
    name: z.string().nullable(),
    breed: z.string().nullable(),
    age: z.string().nullable(),
  })),
  trainingChallenges: z.array(z.object({
    summary: z.string(),
    customerWords: z.string().nullable().describe("Short exact quote from the customer, or null"),
  })),
  desiredOutcomes: z.array(z.string()),
  motivations: z.array(z.string()),
  recommendation: z.object({
    programId: z.enum(PROGRAM_IDS).nullable(),
    asDescribed: z.string(),
    quote: z.string().describe("Exact words the salesperson used when recommending it"),
  }).nullable(),
  quotedPrices: z.array(z.object({
    amountDollars: z.number(),
    forWhat: z.string(),
    quote: z.string().describe("Exact words containing the price"),
  })),
  questions: z.array(z.string()),
  internalObjections: z.array(z.string()),
  contentTags: z.array(z.enum(CONTENT_TAGS)),
  agreedNextSteps: z.array(z.string()),
  askedNotToBeContacted: z.boolean(),
  followUpAppropriate: z.boolean(),
  manualReviewReasons: z.array(z.string()),
});
export type Analysis = z.infer<typeof AnalysisSchema>;

// CUSTOMER-FACING. Plain text fields and ids of approved content.
export const CopySchema = z.object({
  headline: z.string(),
  introduction: z.string(),
  goals: z.array(z.string()),
  challengesSummary: z.string(),
  whyRecommended: z.string(),
  faqs: z.array(z.object({
    faqId: z.string().describe("id of an approved FAQ"),
    question: z.string().describe("The approved question, worded the way this customer would ask it"),
  })),
  nextSteps: z.array(z.string()),
  primaryCta: z.enum(["start_training", "see_program", "save_my_spot"]),
  secondaryCta: z.enum(["call_us", "ask_a_question"]),
  sms: z.string().describe("Text message containing {{personalized_link}} exactly once"),
});
export type Copy = z.infer<typeof CopySchema>;

export const CTA_LABELS = {
  start_training: "Start Training",
  see_program: "See The Full Program",
  save_my_spot: "Save My Spot",
  call_us: "Call Cali K9",
  ask_a_question: "Ask Us A Question",
} as const;

export const LINK_PLACEHOLDER = "{{personalized_link}}";
