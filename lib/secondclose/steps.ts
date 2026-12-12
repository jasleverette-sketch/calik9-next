import { FatalError, getStepMetadata, RetryableError } from "workflow";
import { getDeps, type Deps } from "./deps";
import { describeError, recordError } from "./errors";

export { analyzeCall, generateFollowUp, markFailed, matchCall } from "./pipeline";
export { checkDelivery, deliver, holdMessage } from "./followup";

/**
 * Run one step. Temporary problems back off and retry. Permanent ones stop at
 * once. Errors are rethrown as a short code, because workflow runs store them.
 */
export async function run<T>(stage: string, ids: { callEventId?: string; evaluationId?: string | null }, fn: (d: Deps) => Promise<T>): Promise<T> {
  const deps = await getDeps();
  try {
    return await fn(deps);
  } catch (e) {
    const { code, retryable } = describeError(e);
    const { attempt, maxAttempts } = getStepMetadata();
    const last = !retryable || attempt >= (maxAttempts ?? 4);
    if (last) await recordError(deps.db, stage, e, ids);
    console.error(`[secondclose] ${stage} failed: ${code} (attempt ${attempt})`);
    if (!retryable) throw new FatalError(code);
    throw new RetryableError(code, { retryAfter: attempt ** 2 * 10_000 });
  }
}
