import type { Config } from "../config";
import { isDemo } from "../config";
import { anthropicProvider } from "./anthropic";
import { AiError, type AiProvider } from "./provider";

export async function getAiProvider(cfg: Config): Promise<AiProvider> {
  if (isDemo() && !process.env.ANTHROPIC_API_KEY) return (await import("../demo/ai")).demoProvider();
  switch (cfg.aiProvider) {
    case "anthropic":
      return anthropicProvider(cfg.aiModel);
    // case "openai": return openAiProvider(cfg.aiModel);
    default:
      throw new AiError("unknown_provider", false);
  }
}
