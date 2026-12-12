import { beforeEach, vi } from "vitest";

// Tests never touch the network. Anything that tries is a bug.
beforeEach(() => {
  vi.stubGlobal("fetch", () => { throw new Error("Network access in a test"); });
});

for (const k of Object.keys(process.env)) if (/^(SECONDCLOSE_|GHL_|ANTHROPIC_|VERCEL)/.test(k)) delete process.env[k];
process.env.SECONDCLOSE_ENCRYPTION_KEY = "ab".repeat(32);
