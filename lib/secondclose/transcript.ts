// Deciding whether a transcript is complete enough to trust.

export type Sentence = { mediaChannel?: number; sentenceIndex?: number; transcript?: string };

/** Join the sentences from GoHighLevel's transcription endpoint into labeled turns. */
export function joinSentences(sentences: Sentence[]): string {
  const sorted = [...sentences].sort((a, b) => (a.sentenceIndex ?? 0) - (b.sentenceIndex ?? 0));
  const out: string[] = [];
  let last: number | undefined;
  for (const s of sorted) {
    const t = (s.transcript || "").trim();
    if (!t) continue;
    if (s.mediaChannel !== last || !out.length) out.push(`Speaker ${s.mediaChannel ?? "?"}: ${t}`);
    else out[out.length - 1] += ` ${t}`;
    last = s.mediaChannel;
  }
  return out.join("\n");
}

const MIN_WORDS = 40;
// Normal conversation runs well over 100 words a minute. Under 35 means large parts are missing.
const MIN_WORDS_PER_MINUTE = 35;

export function transcriptQuality(text: string | null, durationSeconds: number | null): "missing" | "partial" | "ok" {
  const words = (text || "").split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;
  if (!words) return "missing";
  if (!durationSeconds) return words < MIN_WORDS ? "partial" : "ok";
  return words < (durationSeconds / 60) * MIN_WORDS_PER_MINUTE ? "partial" : "ok";
}
