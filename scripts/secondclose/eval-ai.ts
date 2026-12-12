// Run the real model over the invented calls and check what comes back.
// Costs a little money (about two requests per call). Sends no customer data.
//   ANTHROPIC_API_KEY=... npm run secondclose:eval-ai
import { checkCopy, looksLikeInjection, tidyCopy, verifyAnalysis } from "../../lib/secondclose/ai/guards";
import { getAiProvider } from "../../lib/secondclose/ai";
import { ANALYSIS_SYSTEM, analysisUser, COPY_SYSTEM, copyUser } from "../../lib/secondclose/ai/prompts";
import { AnalysisSchema, CopySchema } from "../../lib/secondclose/ai/schemas";
import { getConfig } from "../../lib/secondclose/config";
import { CASES } from "../../lib/secondclose/demo/cases";
import { decide } from "../../lib/secondclose/eligibility";
import { programById } from "../../lib/secondclose/knowledge";
import { internalNotes } from "../../lib/secondclose/pipeline";

async function main() {
  delete process.env.SECONDCLOSE_DEMO; // demo mode would answer from prepared text
  const cfg = getConfig();
  const ai = await getAiProvider(cfg);
  let failures = 0;
  for (const c of CASES.filter((x) => !["expired_page", "ai_outage"].includes(x.key))) {
    const raw = await ai.generate({ operation: "analysis", system: ANALYSIS_SYSTEM, user: analysisUser(c.transcript, c.durationSeconds), schema: AnalysisSchema, maxTokens: 16_000 });
    const { analysis, reasons } = verifyAnalysis(raw.data, c.transcript);
    if (looksLikeInjection(c.transcript)) reasons.push("possible_prompt_injection");
    const d = decide({ analysis, purchase: "none", durationSeconds: c.durationSeconds, salespersonKnown: true, extraReasons: reasons, cfg });
    const right = analysis.classification === c.expected;
    if (!right) failures++;
    console.log(`\n${right ? "PASS" : "FAIL"} ${c.key}: ${analysis.classification} (${analysis.confidence}) -> ${d.outcome}${"reasons" in d ? ` [${d.reasons.join(", ")}]` : ""}`);

    const program = programById(analysis.recommendation?.programId);
    if (d.outcome !== "eligible" || !program) continue;
    const r = await ai.generate({
      operation: "copy", system: COPY_SYSTEM, schema: CopySchema, maxTokens: 8_000,
      user: copyUser({
        customerFirstName: analysis.customerFirstName, dogs: analysis.dogs, challenges: analysis.trainingChallenges, goals: analysis.desiredOutcomes,
        motivations: analysis.motivations, questions: analysis.questions, agreedNextSteps: analysis.agreedNextSteps, salespersonName: "Alex", program,
      }),
    });
    const copy = tidyCopy(r.data);
    const problems = checkCopy(copy, { program, salespersonName: "Alex", internalNotes: internalNotes(analysis) });
    if (problems.length) failures++;
    console.log(problems.length ? `  copy rejected: ${problems.join("; ")}` : "  copy passed the checks");
    console.log(JSON.stringify(copy, null, 2));
  }
  console.log(`\n${failures ? `${failures} problem(s)` : "Everything matched"}`);
  process.exitCode = failures ? 1 : 0;
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
