// Send one invented call to a running copy of the site, in the same shape the
// GoHighLevel webhook action uses. Delivers it twice to show the repeat is ignored.
//   npm run secondclose:sample                       (demo server on port 3100)
//   npm run secondclose:sample -- <case> <base url>  (cases: lib/secondclose/demo/cases.ts)
import { LOCATION_ID } from "../../lib/ghl";
import { caseByKey, DEMO_SALESPERSON } from "../../lib/secondclose/demo/cases";

async function main() {
  const [key = "completed_unsold", base = "http://localhost:3100"] = process.argv.slice(2);
  if (/(^|\/\/|\.)calik9\.com/.test(base)) throw new Error("This sends made-up data. Don't point it at the live site.");
  const c = caseByKey(key);
  const run = Date.now().toString(36);
  const body = JSON.stringify({
    customData: {
      locationId: LOCATION_ID, contactId: `sampleContact${run}`, messageId: `sampleCall${run}`,
      callDuration: String(c.durationSeconds), callDirection: "outbound",
      callStartedAt: new Date(Date.now() - c.durationSeconds * 1000).toISOString(),
      salespersonId: DEMO_SALESPERSON.id, transcript: c.transcript,
    },
  });
  for (const attempt of ["first delivery", "same delivery again"]) {
    const res = await fetch(`${base}/api/secondclose/transcript`, {
      method: "POST", body,
      headers: { "Content-Type": "application/json", "x-secondclose-secret": process.env.SECONDCLOSE_WEBHOOK_SECRET || "demo-secret" },
    });
    console.log(`${attempt}: ${res.status} ${await res.text()}`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
