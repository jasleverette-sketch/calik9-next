import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { AiError, type AiProvider } from "./provider";

export function anthropicProvider(model: string): AiProvider {
  let client: Anthropic | null = null;
  return {
    name: "anthropic",
    model,
    async generate({ system, user, schema, maxTokens }) {
      if (!(process.env.ANTHROPIC_API_KEY || "").trim()) throw new AiError("missing_api_key", false);
      client ??= new Anthropic({ timeout: 180_000, maxRetries: 2 });
      let res;
      try {
        res = await client.messages.parse({
          model,
          max_tokens: maxTokens,
          system,
          messages: [{ role: "user", content: user }],
          output_config: { format: zodOutputFormat(schema), effort: "high" },
        });
      } catch (e) {
        // Most specific first. Provider messages can echo input, so only a code leaves here.
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new AiError("auth", false);
        if (e instanceof Anthropic.NotFoundError) throw new AiError("unknown_model", false);
        if (e instanceof Anthropic.RateLimitError) throw new AiError("rate_limited", true);
        if (e instanceof Anthropic.BadRequestError) throw new AiError("bad_request", false);
        if (e instanceof Anthropic.APIConnectionError) throw new AiError("connection", true);
        if (e instanceof Anthropic.APIError) throw new AiError(`http_${e.status ?? "unknown"}`, true);
        throw new AiError("invalid_output", true); // the SDK could not parse the response against the schema
      }
      if (res.stop_reason === "refusal") throw new AiError("refused", false);
      if (res.stop_reason === "max_tokens") throw new AiError("truncated", true);
      const parsed = schema.safeParse(res.parsed_output);
      if (!parsed.success) throw new AiError("invalid_output", true);
      return { data: parsed.data, model: res.model, inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens };
    },
  };
}
