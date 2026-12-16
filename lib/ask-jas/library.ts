import { readFile } from "node:fs/promises";
import path from "node:path";
import { createDecipheriv } from "node:crypto";
import { gunzipSync } from "node:zlib";

/**
 * Ask Jas library: transcripts and captions of Jas's own content, split into passages.
 *
 * This repo is public, so the library is committed only in encrypted form
 * (data/ask-jas-library.enc and data/mentor-library.enc, AES-256-GCM over gzipped JSON). The key lives in the
 * Vercel env var ASK_JAS_LIBRARY_KEY (base64, 32 bytes). Rebuild the file with
 * scripts/ask-jas-pack.mjs.
 */

export type Passage = {
  id: string; // "<item id>#<n>"
  c: string; // category
  t: string; // title
  d: string; // date
  l: string; // public link (reels / YouTube only)
  x: string; // passage text
};

type Indexed = Passage & { len: number; tf: Map<string, number> };
type Library = { docs: Indexed[]; df: Map<string, number>; avg: number };

const cache = new Map<string, Promise<Library>>();

const STOP = new Set(
  "a an and are as at be but by can do does for from get got have how i if in into is it its just like me my of on or so that the their them then there they this to too up was we what when where which who why will with you your dont im ive".split(" "),
);

export function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9' ]+/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/'s$|'/g, ""))
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w));
}

async function load(file: string): Promise<Library> {
  const key = process.env.ASK_JAS_LIBRARY_KEY;
  if (!key) throw new Error("ASK_JAS_LIBRARY_KEY is not set");
  const buf = await readFile(path.join(process.cwd(), "data", file));
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(buf.length - 16);
  const body = buf.subarray(12, buf.length - 16);
  const decipher = createDecipheriv("aes-256-gcm", Buffer.from(key, "base64"), iv);
  decipher.setAuthTag(tag);
  const json = gunzipSync(Buffer.concat([decipher.update(body), decipher.final()])).toString("utf8");
  const passages: Passage[] = JSON.parse(json);

  const df = new Map<string, number>();
  let total = 0;
  const docs = passages.map((p) => {
    const toks = tokens(`${p.t} ${p.x}`);
    const tf = new Map<string, number>();
    for (const w of toks) tf.set(w, (tf.get(w) ?? 0) + 1);
    for (const w of tf.keys()) df.set(w, (df.get(w) ?? 0) + 1);
    total += toks.length;
    return { ...p, len: toks.length, tf };
  });
  return { docs, df, avg: total / Math.max(docs.length, 1) };
}

export function getLibrary(file = "ask-jas-library.enc"): Promise<Library> {
  let p = cache.get(file);
  if (!p) {
    p = load(file).catch((e) => (cache.delete(file), Promise.reject(e)));
    cache.set(file, p);
  }
  return p;
}

/** BM25 search; at most two passages from any one video so answers draw on several sources. */
export async function search(query: string, k = 8, file = "ask-jas-library.enc", perItemMax = 2): Promise<Passage[]> {
  const { docs, df, avg } = await getLibrary(file);
  const q = [...new Set(tokens(query))];
  const N = docs.length;
  const scored: [number, Indexed][] = [];
  for (const d of docs) {
    let s = 0;
    for (const w of q) {
      const f = d.tf.get(w);
      if (!f) continue;
      const n = df.get(w) ?? 0;
      s += Math.log(1 + (N - n + 0.5) / (n + 0.5)) * ((f * 2.2) / (f + 1.2 * (0.25 + (0.75 * d.len) / avg)));
    }
    if (s > 0) scored.push([s, d]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  const perItem = new Map<string, number>();
  const out: Passage[] = [];
  for (const [, d] of scored) {
    const item = d.id.split("#")[0];
    const n = perItem.get(item) ?? 0;
    if (n >= perItemMax) continue;
    perItem.set(item, n + 1);
    out.push({ id: d.id, c: d.c, t: d.t, d: d.d, l: d.l, x: d.x });
    if (out.length >= k) break;
  }
  return out;
}
