import { getAiProvider } from "./ai";
import type { AiProvider } from "./ai/provider";
import { getConfig, isDemo, type Config } from "./config";
import { getDb, type Db } from "./db";
import { realGhl, type Ghl } from "./ghl";

// What the pipeline needs from outside. Tests pass fakes and a fixed clock.
export type Deps = { db: Db; ghl: Ghl; ai: AiProvider; cfg: Config; now: () => Date };

export async function getDeps(): Promise<Deps> {
  const cfg = isDemo() ? (await import("./demo/seed")).demoConfig() : getConfig();
  return {
    db: await getDb(),
    ghl: isDemo() ? (await import("./demo/ghl")).demoGhl() : realGhl(cfg),
    ai: await getAiProvider(cfg),
    cfg,
    now: () => new Date(),
  };
}
