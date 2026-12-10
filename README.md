# Khoon Connect

**Har boond, waqt par** — every drop, on time.

Khoon Connect is an agentic blood donor coordination platform for Peshawar, Pakistan. Thalassemia patients often need transfusions every two to four weeks; this app replaces fragmented group-chat follow-ups with structured requests, compatible-donor matching, staged outreach, and an auditable coordinator workflow.

> **LLM for language, deterministic rules for medical safety.** A language model may parse a request or draft friendly language; blood compatibility, donor eligibility, ranking, and escalation are enforced by deterministic TypeScript and Postgres rules. Confirm blood group and donation decisions with the patient’s clinical team. This is a coordination tool, not medical advice.

## What it does

- Parses English, Urdu, and Roman Urdu donor requests, then requires a coordinator to review and confirm the editable result before creating anything.
- Applies the red-cell recipient-to-donor compatibility table, age/weight/donation interval checks, availability, recent-contact limits, and quiet hours.
- Ranks eligible donors by exact group match, distance, reliability, donation recency, and contact recency.
- Starts outreach in waves, tracks replies through tokenized links, escalates the radius after timeouts, stops outstanding contact when enough units accept, and raises a human-follow-up alert when all tiers are exhausted.
- Supports donor self-service availability, donation history, and public accept/decline replies without an account.
- Plans fair, 120-day donor rotations for recurring transfusions and opens scheduled requests three days ahead.
- Includes a live coordinator activity feed, masked Peshawar map, phone-style message simulator, demo controls, and an optional Twilio WhatsApp dispatcher.

## Architecture

```mermaid
flowchart LR
  C[Coordinator / Donor] --> N[Next.js App Router]
  N -->|SSR auth cookies| A[Supabase Auth]
  N -->|typed queries + RLS| P[(Postgres)]
  P -->|PostGIS ranking| P
  P -->|pg_cron every 20 seconds| T[agent_tick]
  T --> W[Outreach waves + outbox]
  W --> R[Public response token]
  R -->|idempotent accept / decline| P
  P -->|postgres_changes| UI[Realtime dashboard + simulator]
  N --> I[agent-intake Edge Function]
  I -->|optional OpenAI-compatible fetch| L[LLM parser]
  I -->|no key / failure| F[Deterministic parser]
  P -->|optional queued WhatsApp messages| D[dispatch-messages Edge Function]
  D --> TW[Twilio]
```

### Agent loop and safety

1. A coordinator pastes a request. The `agent-intake` Edge Function uses a configured OpenAI-compatible endpoint when available and validates its response. Missing keys, invalid output, or an endpoint failure falls back to the rule parser.
2. The coordinator edits and confirms the parsed details. The server validates the payload and creates a request.
3. `agent_tick()` takes a transaction advisory lock, claims eligible work with `FOR UPDATE SKIP LOCKED`, applies PostGIS distance and donor-eligibility rules, then starts the first wave.
4. Donors reply using a single-use-looking, expiring token (repeated clicks are idempotent). A timeout marks pending outreach as no-response, logs why, and expands the radius. Critical requests can contact during quiet hours; other requests wait until 08:00 Asia/Karachi.
5. Once enough units are confirmed, pending outreach is cancelled and thank-you messages are queued. Coordinators later record donated/no-show outcomes; donations update donor reliability and the request reaches `fulfilled` when enough units are recorded.

Core matching and escalation do not call an LLM or depend on external network access. The database is the source of truth for messages, outreach, request transitions, and agent events.

## Supabase features

- **Postgres + PostGIS:** transactional state machine, explicit compatibility rules, distance eligibility, ranking, and rotations.
- **RLS:** coordinators manage coordination data; logged-in donors can see/update only their own donor row and read their own outreach/messages; anonymous users can only use the token-response/stat functions.
- **Realtime:** request, outreach, message, and agent-event changes update the dashboard, request timeline, and simulator.
- **Edge Functions:** language intake with a deterministic fallback; optional Twilio dispatcher isolated from the core workflow.
- **pg_cron:** a 20-second agent heartbeat and a daily rotation-request opener.
- **Auth:** email/password accounts for coordinators and donors. Coordinator registration requires a server-side invite code.

## Screenshots

The UI is data-driven and the repository does not include fabricated dashboard screenshots. Start the seeded local stack and capture the live dashboard, request timeline, and donor simulator for your deployment or demo.

## Local setup

Requirements: Node.js 20.12+ (tested with Node 24), npm, and Docker Desktop (or a Docker-compatible runtime) for local Supabase.

On Windows PowerShell, if script execution policy blocks `npm.ps1` or `npx.ps1`, use the corresponding `npm.cmd` and `npx.cmd` commands.

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Create local environment settings:
   ```powershell
   Copy-Item .env.example .env.local
   ```
3. Start the local Supabase services and copy the printed URL, publishable key, and secret key into `.env.local`:
   ```powershell
   npx supabase start
   ```
4. Apply migrations and seed the Peshawar demo data:
   ```powershell
   npm run db:reset
   ```
5. Create the demo coordinator and start the app:
   ```powershell
   npm run seed:users
   npm run dev
   ```

Open `http://localhost:3000`. If you change the database schema, regenerate types using `npm run db:types`. `npm run db:reset` drops and recreates the **local** database; do not point it at production.

The seed includes five approximate Peshawar hospital locations, 80 clearly fake donor phone numbers, six thalassemia patients, rotations, two requests in different states, and initial agent activity. Map points are approximate and must not be used for dispatch or emergency routing.

### Demo coordinator

- Email: `demo@khoonconnect.app`
- Password: `KhoonDemo#2026`

The account is created by `npm run seed:users` using the Supabase Auth admin API; it is never inserted directly into `auth.users` by SQL. The demo credentials are for local judging only. Set a new password or disable the user before sharing a deployed instance.

## Environment variables

Copy `.env.example` to `.env.local`. Never commit `.env.local` or a real key.

| Variable | Use |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser/server SSR publishable key (`sb_publishable_...`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Legacy public key fallback |
| `SUPABASE_SECRET_KEY` | Server-only Supabase secret key (`sb_secret_...`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Legacy server-only key fallback |
| `LLM_BASE_URL` | OpenAI-compatible API base URL; append `/chat/completions` in the function |
| `LLM_API_KEY` | Optional server-side model key; omitted or failing calls use rules |
| `LLM_MODEL` | Optional model identifier |
| `COORDINATOR_INVITE_CODE` | Required server-side for coordinator self-registration |
| `NEXT_PUBLIC_APP_URL` | Public app origin, used when configuring deployed message links |
| `TWILIO_ACCOUNT_SID` | Optional Twilio account for WhatsApp dispatch |
| `TWILIO_AUTH_TOKEN` | Optional Twilio credential; server/Edge Function only |
| `TWILIO_FROM_NUMBER` | Optional Twilio WhatsApp-enabled sender |
| `SUPABASE_ACCESS_TOKEN` | Optional CLI access token for a hosted Supabase project |
| `SUPABASE_PROJECT_REF` | Optional hosted project reference |

Set the `settings.app_url` value to the deployed origin before sending response links from a hosted database, for example:

```sql
update public.settings
set app_url = 'https://your-app.example'
where id = 1;
```

### Verification

```powershell
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
```

`npm run verify` runs lint, typecheck, unit tests, and build in sequence. Playwright skips browser tests with a clear reason if Chromium is not installed; install it with `npx playwright install chromium`. The end-to-end workflow also requires a running, seeded Supabase project and demo coordinator.

Database checks:

```powershell
npx supabase start
npx supabase db reset
npx supabase test db
npm run db:types
npm run seed:users
npx supabase functions serve agent-intake
```

The pgTAP suite covers compatibility, donor ranking exclusions, response idempotency, wave escalation, and anonymous table/function privileges. The intake Edge Function has a deterministic no-key path; exercise its runtime with `supabase functions serve agent-intake` both with and without `LLM_*` environment variables. This Edge Function check is separate from the automated Vitest suite.

## Demo script for judges (2 minutes)

1. Sign in with the local demo coordinator account; show the Peshawar dashboard, live activity feed, and approximate masked donor map.
2. Create a request by pasting `B- chahiye, Lady Reading Hospital, kal subah 10 baje, 2 bottles`. Review and edit the parsed values; confirm to begin matching.
3. Open the request timeline and show the eligible donor scores, human-readable reasons, and countdown.
4. Open **Demo controls**, keep auto replies off, and wait for the 45-second demo timeout. Click **Run agent now** to start a wider wave and point out the logged escalation reason.
5. Open **Donor simulator**, accept a message, then return to the request. Mark the donor donated and show the fulfilled state when enough units are recorded.
6. For a recurring-care example, open a patient, plan a rotation, and inspect primary donors and two backups per transfusion unit.

For a quick acceptance demo, enable auto-simulated replies and adjust the accept probability in Demo controls. Disable it for manual simulator replies or escalation testing.

## Optional WhatsApp

The core app always works with simulator messages. To add Twilio:

1. Configure the `TWILIO_*` secrets in Supabase Functions and deploy `dispatch-messages`.
2. Enqueue only messages explicitly marked `channel = 'whatsapp'` after confirming consent and your WhatsApp templates.
3. Review and apply `supabase/optional/enable_whatsapp_dispatch.sql` to schedule dispatch. This optional cron is intentionally not in the core migrations.

## Vercel deployment without a separate backend host

This repository is a Next.js app and can be deployed directly from GitHub to Vercel. Vercel builds and hosts the Next.js pages and `/api/*` route handlers together, so you do not need to deploy a separate Node/Express API service.

For a frontend preview, import `m-saad-1/khoon-connect` in Vercel and deploy with the detected Next.js framework settings. The project builds without environment variables. The public landing page and UI render, while database-backed features show their “connect Supabase” states and cannot sign in, save requests, or load live donor data.

For the complete app, connect the Vercel deployment to an already hosted Supabase project by setting `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and the server-only `SUPABASE_SECRET_KEY` in Vercel’s project environment variables. Apply the database migrations to that Supabase project as described below. This uses Supabase as a managed database/auth service; no separate app backend server or Supabase Edge Function deployment is required for the core UI. The intake API uses its deterministic parser if the optional `agent-intake` function is not deployed. WhatsApp dispatch and LLM parsing remain optional integrations.

Set `NEXT_PUBLIC_APP_URL` to the Vercel deployment origin when using response links. Never expose `SUPABASE_SECRET_KEY` or any Twilio credential as a `NEXT_PUBLIC_*` variable. Redeploy after changing environment variables.

## Full-feature deployment (Supabase)

1. Create a Supabase project and configure the publishable key, secret key, coordinator invite code, and `settings.app_url`.
2. Link and push migrations:
   ```powershell
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
3. Set Edge Function secrets for optional LLM/Twilio integration and deploy:
   ```powershell
   npx supabase secrets set LLM_BASE_URL=... LLM_API_KEY=... LLM_MODEL=...
   npx supabase functions deploy agent-intake
   npx supabase functions deploy dispatch-messages
   ```
4. Create `demo@khoonconnect.app` with `npm run seed:users` only if you intend to run the public judging demo; otherwise create a coordinator via the invite-code signup flow.
5. Deploy the Next.js app to Vercel and set the variables from `.env.example`. Never add a secret key to a `NEXT_PUBLIC_*` variable.

PostGIS, pg_cron, the relevant RLS policies, and realtime publication membership are managed by the database migration. Verify provider availability and project-level cron limits before production rollout.

## Future work

- WhatsApp Business API templates, consent management, and delivery receipts.
- Blood bank inventory synchronization and hospital workflow integrations.
- Urdu voice-note transcription with human confirmation.
- Privacy, retention, and clinical governance review with local partner organizations.

## License

MIT. See [LICENSE](./LICENSE).
