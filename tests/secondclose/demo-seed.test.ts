import { afterAll, beforeAll, expect, test } from "vitest";
import { migrate, openPglite, type Db } from "@/lib/secondclose/db";
import { demoGhl } from "@/lib/secondclose/demo/ghl";
import { DEMO_TOKENS, seedDemo } from "@/lib/secondclose/demo/seed";
import { lookupPlan } from "@/lib/secondclose/page";

let db: Db;
beforeAll(async () => {
  db = await openPglite();
  await migrate(db);
  await seedDemo(db);
});
afterAll(() => db.close());

test("the demo shows every dashboard state and never sends", async () => {
  const rows = await db.query<{ customer_first_name: string; status: string }>("select customer_first_name, status from secondclose.evaluations");
  expect(Object.fromEntries(rows.map((r) => [r.customer_first_name ?? "?", r.status]))).toEqual({
    Parker: "approved", Dana: "closed", Harper: "closed", Jordan: "closed", Morgan: "approved", Reese: "closed",
    Riley: "needs_review", Casey: "needs_review", "?": "failed", Skyler: "needs_review", Quinn: "pending_approval", Avery: "pending_approval",
  });
  const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from secondclose.messages where status = 'simulated'");
  expect(n).toBe(2);
  expect(demoGhl().sent).toEqual([]);
});

test("demo links work, and the old one has expired", async () => {
  expect((await lookupPlan(db, DEMO_TOKENS.active, new Date())).kind).toBe("ok");
  expect((await lookupPlan(db, DEMO_TOKENS.expired, new Date())).kind).toBe("expired");
});
