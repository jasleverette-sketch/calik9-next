import { AiError, type AiProvider } from "../ai/provider";
import type { Copy } from "../ai/schemas";
import { faqsFor, PROGRAMS } from "../knowledge";
import { CASES } from "./cases";

/**
 * Stands in for the model in tests and demo mode. It looks up prepared answers
 * for the synthetic calls, so it says nothing about how well a real model
 * performs. scripts/secondclose/eval-ai.ts checks that.
 */
export function demoProvider(overrides: { copy?: (attempt: number) => Partial<Copy>; fail?: AiError } = {}): AiProvider & { prompts: { operation: string; user: string }[] } {
  const prompts: { operation: string; user: string }[] = [];
  let copies = 0;
  return {
    name: "demo", model: "demo-fixtures", prompts,
    async generate({ operation, user, schema }) {
      prompts.push({ operation, user });
      if (overrides.fail) throw overrides.fail;
      const raw = operation === "analysis" ? analysis(user) : { ...writeCopy(user), ...overrides.copy?.(++copies) };
      const parsed = schema.safeParse(raw);
      if (!parsed.success) throw new AiError("invalid_output", false);
      return { data: parsed.data, model: "demo-fixtures", inputTokens: null, outputTokens: null };
    },
  };
}

function analysis(user: string) {
  const c = CASES.find((x) => user.includes(x.transcript.slice(0, 120)));
  if (!c) throw new AiError("no_fixture", false);
  return c.analysis;
}

function writeCopy(user: string): Copy {
  const json = user.match(/<customer_details_\w+>\n([\s\S]*?)\n<\/customer_details_/)![1];
  const d = JSON.parse(json) as { customerFirstName: string | null; dogs: { name: string | null }[]; goals: string[]; agreedNextSteps: string[] };
  const program = PROGRAMS.find((p) => user.includes(`Recommended program: ${p.name}\n`))!;
  const seller = user.match(/^Salesperson: (.+)$/m)![1];
  const dog = d.dogs[0]?.name ?? "your dog";
  const hi = d.customerFirstName ? `Hi ${d.customerFirstName}, thanks` : "Thanks";
  const allowed = faqsFor(program).map((f) => f.id);
  return {
    headline: `Calm walks for you and ${dog}`,
    introduction: `${hi} for taking the time to tell me about ${dog}. Here is a short recap of what we talked about and the plan I think fits best, so you have it all in one place.`,
    goals: d.goals.length ? d.goals : ["Calmer everyday walks"],
    challengesSummary: `Walks go well until another dog shows up, and then it is lunging and barking. ${dog === "your dog" ? "Your dog" : dog} knows sit and down at home, but hasn't had the chance to practice them when there is a lot going on.`,
    whyRecommended: `Private sessions give you and ${dog} a foundation first. From there, the semi-private sessions and group classes add other dogs a little at a time, with a trainer next to you, which is the exact situation that is hard right now.`,
    faqs: [
      { faqId: "locations", question: "Where would we go for training?" },
      { faqId: "handler_attends", question: "Do I come to the sessions too?" },
      { faqId: "payment_plans", question: "Can I pay over time?" },
      { faqId: "results_vary", question: "How soon will we notice a difference?" },
    ].filter((f) => allowed.includes(f.faqId)),
    nextSteps: d.agreedNextSteps.length ? d.agreedNextSteps : ["Look over the plan", "Reply to my text with any questions"],
    primaryCta: "see_program",
    secondaryCta: "call_us",
    sms: `Hey${d.customerFirstName ? ` ${d.customerFirstName}` : ""}, ${seller} here with Cali K9! It was great talking with you about ${dog}. I put together a little recap of what we discussed and some helpful next steps for you. {{personalized_link}}`,
  };
}
