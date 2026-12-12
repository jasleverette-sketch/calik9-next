# SecondClose

After a $27 evaluation call that did not end in a sale, SecondClose writes a personal recap page and texts the customer one link, 30 minutes after the call ended. Staff review everything at `/secondclose`.

Background and design decisions: [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).

**Status:** works end to end with invented calls. Not yet run against a real GoHighLevel webhook, a real text message, the real AI model, or a hosted database. See [Known limitations](#known-limitations).

## Try it now

```bash
npm install
npm run secondclose:demo
```

This runs on an in-memory database with invented people. It can't reach GoHighLevel or text anyone.

- Dashboard: http://localhost:3100/secondclose (no password in the demo)
- A customer page: http://localhost:3100/plan/demo-morgan-and-biscuit-0000000000000000000
- An expired page: http://localhost:3100/plan/demo-parker-and-maple-000000000000000000000
- Send a sample call through the real webhook and workflow: `npm run secondclose:sample`

Vercel previews without `SECONDCLOSE_DATABASE_URL` run the same demo. Each server there has its own copy, so a change may disappear on the next click. Production never runs the demo.

## Turning texting on and off

A text goes out only when **all** of these are true:

1. `SECONDCLOSE_MODE` is `APPROVAL_REQUIRED` or `AUTOMATIC`, both now and when the call came in.
2. Texting is on in the dashboard. It starts off.
3. It was approved: by a person, or by the rules in `AUTOMATIC`.
4. Every check just before sending passes: no purchase, not opted out, allowed hours, page live, not texted in the last 14 days.
5. Outside production, the contact is listed in `SECONDCLOSE_TEST_CONTACT_IDS`.

| Mode | What happens |
|---|---|
| `DRY_RUN` (default, and used for any unrecognized value) | Pages and texts are drafted. Nothing is ever sent, even if the mode changes later. |
| `APPROVAL_REQUIRED` | Every text waits for someone to press Approve. |
| `AUTOMATIC` | Clear cases send on their own. Anything uncertain still waits for a person. |

**To stop everything:** open `/secondclose` and press **Turn off all texting**. It takes effect immediately. Texts that come due while it is off are put on hold and need approving again. If the dashboard is down, set `SECONDCLOSE_MODE=DRY_RUN` in Vercel and redeploy.

## Environment variables

Set these in Vercel. Never commit them. Use different values for Preview and Production.

| Name | What it is |
|---|---|
| `SECONDCLOSE_MODE` | See above |
| `SECONDCLOSE_DATABASE_URL` | Postgres connection string. On Supabase use the **transaction pooler** string |
| `SECONDCLOSE_ENCRYPTION_KEY` | 32 random bytes: `openssl rand -hex 32`. Losing it breaks unsent links |
| `SECONDCLOSE_WEBHOOK_SECRET` | `openssl rand -hex 32`. The same value goes in the GoHighLevel webhook |
| `SECONDCLOSE_GHL_API_TOKEN` | New private integration token, scopes below |
| `SECONDCLOSE_SALESPEOPLE` | `[{"id":"<GoHighLevel user id>","name":"First name"}]`. Optional `"fromNumber":"+1…"` per person |
| `SECONDCLOSE_DASHBOARD_PASSWORD` | At least 12 characters. Changing it signs everyone out |
| `ANTHROPIC_API_KEY` | From the Claude Console |
| `CRON_SECRET` | `openssl rand -hex 32`. Vercel sends it to the daily cleanup job |

Optional, with defaults:

| Name | Default | |
|---|---|---|
| `SECONDCLOSE_CALENDAR_IDS` | "Evaluation Call With Cali K9" | Comma-separated evaluation calendars |
| `SECONDCLOSE_LOCATION_ID` | the Cali K9 location | Any other location is refused |
| `SECONDCLOSE_MIN_DURATION_SECONDS` | `600` | Shorter calls need a person |
| `SECONDCLOSE_MATCH_BEFORE_MINUTES` / `_MATCH_AFTER_MINUTES` | `60` / `180` | How far a call can be from its appointment |
| `SECONDCLOSE_MIN_CONFIDENCE` | `0.8` | Below this, a person decides |
| `SECONDCLOSE_AI_MODEL` | `claude-opus-5-5` | |
| `SECONDCLOSE_AI_PROVIDER` | `anthropic` | Others plug into `lib/secondclose/ai/` |
| `SECONDCLOSE_SEND_DELAY_MINUTES` | `30` | After the call ended |
| `SECONDCLOSE_SEND_START_HOUR` / `_SEND_END_HOUR` | `9` / `20` | In the customer's timezone |
| `SECONDCLOSE_FALLBACK_TIMEZONES` | Los Angeles, New York | With no timezone on file, the hour must be allowed in all of these |
| `SECONDCLOSE_TIMEZONE` | `America/Los_Angeles` | The GoHighLevel location's timezone |
| `SECONDCLOSE_MAX_SEND_AGE_HOURS` | `24` | Older follow-ups are held |
| `SECONDCLOSE_REPEAT_CONTACT_DAYS` | `14` | |
| `SECONDCLOSE_SUPPRESS_TAGS` | none | Contacts with these tags are never texted |
| `SECONDCLOSE_CUSTOMER_TAGS` | `academy-package-purchase` | Tags that mean "already a customer" |
| `SECONDCLOSE_TEST_CONTACT_IDS` | none | The only people previews can text |
| `SECONDCLOSE_PAGE_TTL_DAYS` | `30` | |
| `SECONDCLOSE_TRANSCRIPT_TTL_HOURS` | `24` | Upper limit. Normally cleared right after analysis |
| `SECONDCLOSE_RETENTION_DAYS` | `180` | Then the whole record is deleted |
| `SECONDCLOSE_PUBLIC_BASE_URL` | `https://calik9.com` in production | Start of the texted link |
| `SECONDCLOSE_INSPECT_PAYLOADS` | off | `true` stores webhook field names and types, never values |
| `SECONDCLOSE_DEMO` | off | `true` runs the local demo |

## Database

Use a Supabase project of its own, or any Postgres 14+. Then, once, and again after any new migration:

```bash
SECONDCLOSE_DATABASE_URL='…' npm run secondclose:migrate
```

Tables live in a private `secondclose` schema that Supabase's public API does not expose. Row level security is on with no policies, so only the server's own connection can read them. Migrations are in `lib/secondclose/db/migrations/`.

**What is stored:** first name, last initial, dog, call times and length, the analysis, the page text, GoHighLevel ids, and page activity. Phone numbers, emails and full last names are never stored. Transcripts are encrypted and cleared once analyzed. GoHighLevel keeps the original.

## GoHighLevel

### Private integration

Scopes can't be added to the existing integration, so create a new one (Settings, Private Integrations) with:

`contacts.readonly`, `calendars.readonly`, `payments/transactions.readonly`, `conversations.readonly`, `conversations/message.readonly`, `conversations/message.write`, and optionally `users.readonly`.

Check it without reading or changing any customer data:

```bash
SECONDCLOSE_GHL_API_TOKEN='…' npm run secondclose:check-ghl
```

### Workflow

Keep it in draft until you are ready to test.

1. Call recording and transcription must be on in Settings, Phone.
2. New workflow. Trigger: **Transcript Generated**. Filter: Call Type is the one your team uses, Duration is at least 60 seconds. Leave short calls in, because the system has to see callbacks and reschedules.
3. Action: **Webhook**, method POST, URL `https://calik9.com/api/secondclose/transcript`.
4. Header: `x-secondclose-secret` with the value of `SECONDCLOSE_WEBHOOK_SECRET`.
5. Add the fields below as **Custom Data** (key and value rows). Don't type a raw JSON body: quotes and line breaks in a transcript would break it.

### Field mapping

| Key | Choose in the value picker | Needed |
|---|---|---|
| `locationId` | Location ID | Yes |
| `contactId` | Contact ID | Yes |
| `messageId` | The call's message ID | Strongly recommended. It identifies the call and allows fetching the transcript |
| `transcript` | `{{full transcript}}` from the trigger | Recommended |
| `callDuration` | Call duration | Recommended. Seconds or `mm:ss` |
| `callStartedAt` / `callEndedAt` | Call start or end time | Recommended |
| `callDirection` | Call direction | Optional |
| `salespersonId` | The user on the call | Recommended |

> **These mappings have not been tested with a real delivery.** GoHighLevel's documentation names only `{{full transcript}}`. The other values have to be picked in the workflow editor, and some may not exist.
>
> To confirm them: set `SECONDCLOSE_INSPECT_PAYLOADS=true`, run one test call to a staff phone, then open **Recent webhook fields** at the bottom of the dashboard. It shows every field name, its type and its length, with no customer data. Map what is there, record the result in this section, and turn the setting off.

If something is missing, the system looks it up from `messageId`. With no end time at all, it uses the time the webhook arrived, so a text can be late but never early. With no length or salesperson, a person has to approve.

Example payload (invented):

```json
{
  "customData": {
    "locationId": "<location id>",
    "contactId": "exampleContact123",
    "messageId": "exampleMessage123",
    "callDuration": "1294",
    "callDirection": "outbound",
    "callStartedAt": "2026-12-14T20:00:00Z",
    "salespersonId": "exampleUser123",
    "transcript": "Speaker 1: Hi, this is Alex with Cali K9..."
  }
}
```

Responses: `202` accepted, `200` already had it, `400` unusable, `401` wrong secret, `403` wrong location, `413` too large, `503` try again.

## Going live

1. Create the database, the GoHighLevel integration and the variables above. Run the migration and `secondclose:check-ghl`.
2. `ANTHROPIC_API_KEY=… npm run secondclose:eval-ai` runs the real model over the invented calls. Every line should say PASS. Read the pages it writes.
3. Merge to `main` with `SECONDCLOSE_MODE=DRY_RUN`. **Merging deploys calik9.com.** Nothing can be sent in this mode.
4. Turn on the GoHighLevel workflow. Confirm the field mapping, then review about a week of drafts against what really happened on the calls.
5. Set `APPROVAL_REQUIRED`, redeploy, turn on texting, and approve one for a staff member's own contact first. Check the sender number, the link and the delivery status.
6. Move to `AUTOMATIC` only once approvals have become routine.

To receive webhooks on a Vercel preview instead, the preview needs its own variables. If Deployment Protection is on, also add Vercel's `x-vercel-protection-bypass` header to the webhook.

## How a call is decided

| Result | When |
|---|---|
| **Follow-up** | Full evaluation, not sold, at least 10 minutes, a clear recommendation, a known salesperson, no purchase, and no doubts |
| **Closed** | Sold, rescheduled, existing customer, general question, or asked not to be contacted |
| **Needs review** | Everything else: callbacks, cut-off calls, missing or partial transcripts, no matching appointment, a second call for the same appointment, a quoted price that differs from the approved one, unclear purchases, low confidence, or text aimed at an AI |

Purchases come from GoHighLevel payment transactions and are recognized by product name, never by amount. The $27 evaluation does not count. A payment that names no product counts as unknown, and unknown never sends on its own.

## Approved content

Prices, program details, FAQ answers, videos and reviews come only from `lib/secondclose/knowledge/index.ts`, where each entry names the page it was copied from. **When a price changes on the site, change it there too.** Pages already sent pick it up the next time they are opened. The AI chooses items by id and can't write its own. `lib/secondclose/ai/guards.ts` rejects copy with prices, offers, guarantees, links, internal notes or pressure, and applies the same rules to edits by staff.

## If something goes wrong

| In the dashboard | What to do |
|---|---|
| Processing failed | Press **Try processing again**. It picks up where it stopped. Transcripts last 24 hours, and after that it needs the message ID |
| Unclear, checking | GoHighLevel did not confirm the text. The system looks for it before any second attempt. If it still can't tell, look at the conversation and record what you see |
| On hold | The reason is shown. Fix it, then approve again |

Error logs hold short codes only, never customer data.

## Tests

```bash
npm test            # all 16 scenarios, plus sending, webhook, privacy and staff actions
npm run typecheck
npm run lint
```

Tests run the real migrations and SQL on an in-memory Postgres. They have no network access.

## Known limitations

- **Not tested for real yet:** a GoHighLevel webhook delivery, the transcript endpoint, sending a text, delivery status, the live AI model, and Supabase. Each needs credentials that don't exist yet.
- The evaluation detail page runs its queries in parallel. Against a small local Postgres stand-in, that failed with several connections ("Index out of range") and worked with one. The stand-in runs one session at a time, which is the likely cause, but this is not proven. Open a detail page early when testing the real database. If it fails, set `max: 1` in `lib/secondclose/db/index.ts`.
- GoHighLevel appointment times come without a timezone. They are read as Pacific, which fits the sampled appointments.
- The sender number is GoHighLevel's default unless `fromNumber` is set for a salesperson.
- Page activity shows in the dashboard. Salespeople don't get an alert yet.
- Purchases paid outside GoHighLevel, or under a different contact, can't be seen.
- Staff share one password and type their own name, so the history relies on honesty.
- Vercel's own request logs include page addresses. Anyone with access to the Vercel project could open a live page from them.
- The daily cleanup also restarts calls that got stuck, so a stuck call can wait up to a day. A redelivery restarts it sooner.

## Where things are

| | |
|---|---|
| `app/api/secondclose/` | Webhook, page activity, daily cleanup |
| `app/plan/[token]/` | The customer page |
| `app/secondclose/` | The staff dashboard |
| `workflows/secondclose.ts` | The order of steps, retries and the 30-minute wait |
| `lib/secondclose/` | All the logic |
| `lib/secondclose/demo/` | Invented people and calls |

Shared files changed outside these folders: `app/layout.tsx` (site scripts moved to `components/SiteScripts.tsx` and skipped on private pages), `Nav`, `Footer` and `AttributionCapture` (also skipped there), `lib/lander-routes.ts`, and `next.config.ts` (headers and workflow support).
