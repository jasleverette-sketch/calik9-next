# SecondClose: discovery and implementation plan

SecondClose turns a finished evaluation call into a personalized recap page and one follow-up text.
It lives inside this site as an isolated feature. No public page was redesigned.

## What discovery found

| Area | Finding | Decision |
|---|---|---|
| Framework | Next.js 16 App Router, React 19, TypeScript, Tailwind v4 | Build as normal routes: `/plan/[token]`, `/secondclose`, `/api/secondclose/*` |
| Hosting | Vercel. Every push to `main` deploys to calik9.com | All work stays on the `secondclose` branch |
| Repo | Public on GitHub | No secrets, customer data or staff identifiers in code, fixtures or docs |
| Database | None | New Postgres (Supabase recommended), private `secondclose` schema |
| Background work | None | Vercel Workflow (`workflow` package): durable steps plus a 30-minute `sleep` |
| Env variables | Vercel project settings, read with `process.env` | Same, prefixed `SECONDCLOSE_` |
| Design | Tokens and buttons in `globals.css`, three brand fonts | Reused as they are |
| Dashboard login | `/kpi` uses a password cookie | Same approach, with a signed and expiring session plus the reviewer's name |
| Site scripts | Meta Pixel, Google Ads, chat widget and attribution capture load from the root layout on every page | Gated off for `/plan/*` and `/secondclose/*` |

## GoHighLevel access today

Tested read-only with the existing private integration.

| Capability | Result | Scope needed |
|---|---|---|
| Contacts, contact appointments | Works | `contacts.readonly` |
| Calendars | Works | `calendars.readonly` |
| Payments: transactions, orders | Works | `payments/transactions.readonly`, `payments/orders.readonly` |
| Opportunities, invoices, products | Works | not needed |
| Read messages, transcripts, SMS status | **401** | `conversations/message.readonly` |
| Search conversations | **401** | `conversations.readonly` |
| Send SMS | Not tested (would message someone) | `conversations/message.write` |
| List users | **401** | `users.readonly` (optional) |

Scopes can't be added to the current integration, so a new private integration is needed.

## How purchases are recorded

`GET /payments/transactions?contactId=…` is the authoritative source.

- Evaluations come from several checkouts and at several amounts, because coupons apply. They all carry
  "Evaluation With Jas" as the charge description.
- A $27 amount alone proves nothing: the self-paced online program also costs $27 a month.
- So purchases are identified by product, never by amount.
- Generic invoices ("Payment for invoice 000…") and large Shopify imports do not name a product.
  Those count as **unknown**, and unknown blocks automatic sending.

## Flow

```
GoHighLevel "Transcript Generated" workflow
  -> POST /api/secondclose/transcript     check secret, normalize, dedupe, encrypt transcript, 202
  -> durable workflow
       1 match the evaluation appointment
       2 get the transcript (webhook, or API fallback)
       3 AI analysis        (internal table only)
       4 purchase check, eligibility rules
       5 AI copy            (never sees objections or notes), copy guard
       6 page + SMS draft   (approval, or automatic)
       7 sleep until call end + 30 min
       8 recheck everything, claim, send once, confirm delivery
```

## Decisions worth knowing

- **Code decides eligibility, not the model.** The model can veto a follow-up but cannot force one.
- **The model never writes prices, links, FAQ answers or testimonials.** It picks IDs from the approved knowledge base.
- **Two switches must both be on to send:** `SECONDCLOSE_MODE` and the dashboard's outbound switch, which starts off.
- **Outside production**, only contacts on an explicit test list can be texted.
- **A second call for the same appointment** joins the same evaluation and holds any unsent text for review.
- **Transcripts** are encrypted, kept only until analysis succeeds, and never passed through workflow payloads or logs.

## Configuration still missing

See [README.md](README.md#environment-variables): new GoHighLevel integration token, webhook secret, database URL,
encryption key, Anthropic API key, dashboard password, and the two salespeople's display names.
