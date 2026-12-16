// Packs the Ask Jas library into data/ask-jas-library.enc (gzip + AES-256-GCM).
// Usage: ASK_JAS_LIBRARY_KEY=<base64 32 bytes> node scripts/ask-jas-pack.mjs path/to/chunks.jsonl [mentor]
// With "mentor", everything goes in (field guide, sales videos, consult calls) and the output is data/mentor-library.enc.
// The input is one JSON passage per line: { id, category, title, date, link, audience, text }.
// Only public-facing categories go in; anything marked audience "internal" (sales videos, calls) is left out.
import { readFileSync, writeFileSync } from "node:fs";
import { createCipheriv, randomBytes } from "node:crypto";
import { gzipSync } from "node:zlib";

const ALLOWED = new Set([
  "instagram_reels", "youtube", "short_form_tips", "canine_intervention",
  "academy_curriculum", "cali_k9_tv", "educational_long_form",
]);
const key = Buffer.from(process.env.ASK_JAS_LIBRARY_KEY || "", "base64");
if (key.length !== 32) throw new Error("Set ASK_JAS_LIBRARY_KEY to 32 bytes, base64");
const src = process.argv[2];
if (!src) throw new Error("Pass the chunks.jsonl path");

const mentor = process.argv[3] === "mentor";
const rows = readFileSync(src, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))
  .filter((r) => mentor || (ALLOWED.has(r.category) && r.audience !== "internal"))
  .map((r) => ({ id: r.id, c: r.category, t: r.title || "", d: r.date || "", l: r.link || "", x: r.text }));

const iv = randomBytes(12);
const cipher = createCipheriv("aes-256-gcm", key, iv);
const body = Buffer.concat([cipher.update(gzipSync(JSON.stringify(rows))), cipher.final()]);
writeFileSync(mentor ? "data/mentor-library.enc" : "data/ask-jas-library.enc", Buffer.concat([iv, body, cipher.getAuthTag()]));
console.log(`Packed ${rows.length} passages`);
