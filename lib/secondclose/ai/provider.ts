import type { z } from "zod";

// The only AI surface the rest of SecondClose sees. To add OpenAI or anyone
// else: implement this interface and register it in ai/index.ts.

export type StructuredRequest<T extends z.ZodType> = {
  operation: "analysis" | "copy";
  system: string;
  user: string;
  schema: T;
  maxTokens: number;
};

export type StructuredResult<T> = { data: T; model: string; inputTokens: number | null; outputTokens: number | null };

export interface AiProvider {
  name: string;
  model: string;
  generate<T extends z.ZodType>(req: StructuredRequest<T>): Promise<StructuredResult<z.infer<T>>>;
}

/** `code` is safe to store and show. The message never contains prompt or response text. */
export class AiError extends Error {
  constructor(public code: string, public retryable: boolean) {
    super(`AI request failed: ${code}`);
  }
}
