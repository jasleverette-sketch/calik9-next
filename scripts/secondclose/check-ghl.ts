// Check that the GoHighLevel token can read what SecondClose needs. Read-only:
// it prints status codes, never data, and it can't test sending.
//   SECONDCLOSE_GHL_API_TOKEN=... npm run secondclose:check-ghl
//   Add -- <contact id> <call message id> to test those lookups with a test contact.
import { GHL_BASE, LOCATION_ID } from "../../lib/ghl";

async function main() {
  const token = (process.env.SECONDCLOSE_GHL_API_TOKEN || process.env.GHL_API_TOKEN || "").trim().replace(/^["']|["']$/g, "");
  if (!token) throw new Error("Set SECONDCLOSE_GHL_API_TOKEN first.");
  const [contact, message] = process.argv.slice(2);
  const V = "2021-07-28", VC = "2021-04-15";
  const checks: [string, string, string][] = [
    ["Calendars (calendars.readonly)", `/calendars/?locationId=${LOCATION_ID}`, VC],
    ["Payments (payments/transactions.readonly)", `/payments/transactions?altId=${LOCATION_ID}&altType=location&limit=1`, V],
    ["Conversations (conversations.readonly)", `/conversations/search?locationId=${LOCATION_ID}&limit=1`, VC],
    ["Users, optional (users.readonly)", `/users/?locationId=${LOCATION_ID}`, V],
  ];
  if (contact) checks.push(["Contact (contacts.readonly)", `/contacts/${contact}`, V], ["Their appointments (contacts.readonly)", `/contacts/${contact}/appointments`, V]);
  if (message) checks.push(
    ["Call details (conversations/message.readonly)", `/conversations/messages/${message}`, VC],
    ["Transcript (conversations/message.readonly)", `/conversations/locations/${LOCATION_ID}/messages/${message}/transcription`, VC]);
  for (const [name, path, version] of checks) {
    const res = await fetch(`${GHL_BASE}${path}`, { headers: { Authorization: `Bearer ${token.replace(/^Bearer\s+/i, "")}`, Version: version, Accept: "application/json" } }).catch(() => null);
    const status = res?.status ?? 0;
    console.log(`${status === 200 ? "ok     " : "MISSING"} ${name}: ${status || "no response"}`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
