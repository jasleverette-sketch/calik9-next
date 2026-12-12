import { getWorkflowMetadata, sleep } from "workflow";

// Durable orchestration. Payloads hold database ids only: no transcript, name
// or message text is ever stored in a workflow run. All logic lives in
// lib/secondclose, where it can be tested without a workflow runtime.

export async function processCallWorkflow(callEventId: string) {
  "use workflow";
  const { workflowRunId } = getWorkflowMetadata();
  let evaluationId: string | null = null;
  let stage = "match";
  try {
    const match = await matchStep(callEventId, workflowRunId);
    if ("done" in match) return match.done;
    evaluationId = match.evaluationId;
    stage = "analyze";
    if (!(await analyzeStep(callEventId, evaluationId)).eligible) return "not_eligible";
    stage = "generate";
    const { messageId, autoSend } = await generateStep(evaluationId);
    if (!messageId || !autoSend) return "waiting_for_approval";
    stage = "send";
    await followUp(messageId);
    return "finished";
  } catch {
    // The step already recorded what went wrong.
    if (stage !== "send") await failStep(callEventId, evaluationId);
    return "failed";
  }
}

/** Started when someone approves a message in the dashboard. */
export async function sendFollowUpWorkflow(messageId: string) {
  "use workflow";
  await followUp(messageId);
}

async function followUp(messageId: string) {
  let sent = false;
  for (let i = 0; i < 60; i++) {
    let r;
    try {
      r = await deliverStep(messageId);
    } catch {
      await holdStep(messageId);
      return;
    }
    if (r.done) {
      sent = r.status === "sent";
      break;
    }
    await sleep(new Date(r.waitUntil)); // costs nothing while waiting
  }
  if (!sent) return;
  for (const wait of ["1m", "10m", "1h"] as const) {
    await sleep(wait);
    try {
      if (await deliveryStep(messageId)) return;
    } catch {
      // Delivery status is informational. The text itself has gone out.
    }
  }
}

// ---------- Steps ----------

async function matchStep(callEventId: string, runId: string) {
  "use step";
  const { matchCall, run } = await lib();
  return run("match", { callEventId }, (d) => matchCall(d, callEventId, runId));
}

async function analyzeStep(callEventId: string, evaluationId: string) {
  "use step";
  const { analyzeCall, run } = await lib();
  return run("analyze", { callEventId, evaluationId }, (d) => analyzeCall(d, callEventId, evaluationId));
}

async function generateStep(evaluationId: string) {
  "use step";
  const { generateFollowUp, run } = await lib();
  return run("generate", { evaluationId }, (d) => generateFollowUp(d, evaluationId));
}

async function deliverStep(messageId: string) {
  "use step";
  const { deliver, run } = await lib();
  return run("send", {}, (d) => deliver(d, messageId));
}

async function deliveryStep(messageId: string) {
  "use step";
  const { checkDelivery, run } = await lib();
  return run("delivery_status", {}, (d) => checkDelivery(d, messageId));
}

async function holdStep(messageId: string) {
  "use step";
  const { holdMessage, run } = await lib();
  await run("hold", {}, (d) => holdMessage(d, messageId, "checks_failed"));
}

async function failStep(callEventId: string, evaluationId: string | null) {
  "use step";
  const { markFailed, run } = await lib();
  await run("fail", { callEventId, evaluationId }, (d) => markFailed(d, callEventId, evaluationId));
}

const lib = () => import("@/lib/secondclose/steps");
