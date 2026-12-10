# Build Prompt: Khoon Connect (paste everything below into Codex / Claude Code / your agent)

---

You are a senior full-stack engineer. Build **Khoon Connect**, a production-quality, fully working hackathon app, then push it to GitHub. Work autonomously from start to finish. Do not stop to ask questions; make sensible decisions and record them in `DECISIONS.md`. Do not leave TODOs, placeholder functions, fake buttons, or "coming soon" screens. Every visible button must work.

## 0. Product summary

Khoon Connect is an **agentic blood donor coordination platform for Peshawar, Pakistan**. Thalassemia patients need transfusions every 2 to 4 weeks, and today this is coordinated through chaotic WhatsApp groups. Khoon Connect replaces that with an autonomous agent that:

1. Accepts a blood request in free text (English, Urdu, or Roman Urdu), e.g. `"B- chahiye, Lady Reading Hospital, kal subah 10 baje, 2 bottles"`, and turns it into structured data.
2. Finds compatible, eligible, nearby donors and ranks them.
3. Contacts donors in **waves**, waits for replies, and **escalates** (bigger radius, next wave) on its own when nobody answers.
4. Locks in confirmations, stops contacting other donors once enough units are confirmed, and thanks them.
5. For thalassemia patients, plans a **recurring donor rotation** ahead of time so no donor is overused, and automatically opens requests before each scheduled transfusion.
6. Logs every decision with a human-readable reason into a live **Agent Activity Feed** (Supabase Realtime).

Design principle to state in the README and the UI: **"LLM for language, deterministic rules for medical safety."** The LLM only parses requests and drafts friendly messages. Blood compatibility, eligibility, ranking, and escalation are deterministic SQL/TypeScript logic with unit tests.

## 1. Tech stack (use exactly this)

- **Next.js (latest stable, App Router) + TypeScript (strict) + Tailwind CSS + shadcn/ui**, lucide-react icons.
- **Supabase**: Postgres, Auth (email + password), Row Level Security, Realtime (postgres_changes), Edge Functions (Deno), `pg_cron`, `postgis`, `pgcrypto`. Use `@supabase/supabase-js` and `@supabase/ssr` for Next.js auth (server components, route handlers, middleware).
- **Maps**: Leaflet + react-leaflet with OpenStreetMap tiles (no API key). Load map components with `next/dynamic` and `ssr: false` to avoid `window is not defined`.
- **LLM**: any OpenAI-compatible Chat Completions endpoint via plain `fetch` (works with OpenAI, Groq, OpenRouter, Gemini's OpenAI-compatible endpoint). Env vars: `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`. **If these are missing or the call fails, fall back to a deterministic rule-based parser and template messages.** The app must be 100% functional with no LLM key.
- **Testing**: Vitest for unit tests. Playwright for one end-to-end smoke test (skip gracefully if browsers cannot be installed, but report it).
- Package manager: npm. Node 20+.

Before writing code, check the installed versions (`node -v`, `npx supabase --version`, Next.js, Tailwind) and follow the **current** official docs for those versions. Supabase CLI v3 and recent Supabase changes matter here:
- New tables in the `public` schema are **not exposed to the Data API by default** on new projects. In migrations, explicitly `grant usage on schema public` and grant the needed table privileges to `authenticated` (and `anon` only where stated), and verify the Data API can reach them. RLS still protects every table.
- Supabase now issues publishable/secret API keys (`sb_publishable_...`, `sb_secret_...`) alongside legacy anon/service_role keys. Support both via env names `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (fall back to `NEXT_PUBLIC_SUPABASE_ANON_KEY`), and server-only `SUPABASE_SECRET_KEY` (fall back to `SUPABASE_SERVICE_ROLE_KEY`).

## 2. Domain rules (must be implemented and unit-tested)

### 2.1 Red cell compatibility (recipient -> allowed donor groups)
| Recipient | Can receive from |
|---|---|
| O- | O- |
| O+ | O+, O- |
| A- | A-, O- |
| A+ | A+, A-, O+, O- |
| B- | B-, O- |
| B+ | B+, B-, O+, O- |
| AB- | AB-, A-, B-, O- |
| AB+ | all eight groups |

Exact group matches are always ranked above compatible non-exact matches (thalassemia patients benefit from exact matches).

### 2.2 Donor eligibility (configurable in a `settings` table)
- Age 18 to 60, weight at least 50 kg.
- At least **90 days** since last whole-blood donation.
- `is_available = true` and not paused.
- Not contacted for another request in the last 7 days unless urgency is `critical` (anti-spam).
- Quiet hours 22:00 to 08:00 **Asia/Karachi**: do not contact unless urgency is `critical`; instead delay the wave until 08:00.

### 2.3 Ranking score (0 to 100), documented in code
Weighted: exact group match, distance to hospital (PostGIS), reliability (accept rate from history, default 0.5), days since last donation, and how recently they were last contacted. Store the score and a short `reason` string on each outreach row.

### 2.4 Waves and escalation
- Urgency: `critical` (needed within 6h), `urgent` (within 24h), `scheduled` (later).
- Radius tiers: 5 km, 10 km, 20 km, 40 km, then whole city.
- Wave size = `min(units_needed * 3, 8)` donors.
- Wave timeout: critical 10 min, urgent 30 min, scheduled 2 h. **Demo mode** (setting `demo_mode = true`) shortens all timeouts to 45 seconds.
- On timeout without enough confirmations: mark pending outreach as `no_response`, log the decision, start the next wave (expanding radius when the current tier is exhausted).
- When confirmed units >= units needed: cancel all remaining pending outreach, queue a polite "no longer needed, thank you" message to them, set request to `confirmed`.
- If all tiers are exhausted: set request to `needs_human`, log it, and show a red alert on the coordinator dashboard.
- Coordinator marks each confirmed donor as `donated` or `no_show`. `donated` updates the donor's `last_donation_at` and reliability. When donated units >= needed, request becomes `fulfilled`.

### 2.5 Request state machine
`new -> matching -> outreach -> confirmed -> fulfilled`, plus `needs_human`, `expired` (needed_by passed), `cancelled`. Enforce valid transitions in one SQL function; invalid transitions raise an error.

### 2.6 Thalassemia rotation planner
Each patient has: blood group, hospital, transfusion interval (days), units per transfusion, next transfusion date. `plan_rotation(patient_id, horizon_days default 120)` creates `rotation_slots` for each transfusion in the horizon and assigns a primary donor plus 2 backups per unit, using eligibility projected to the slot date (90-day rule), spreading load fairly (round-robin by least recently assigned). A daily cron job `open_due_rotation_requests()` creates a `scheduled` blood request 3 days before each slot, pre-filled and pre-ranked with the assigned donors as wave 1. Provide a "Trigger next transfusion now" button for demos.

## 3. Database (Supabase migrations in `supabase/migrations`)

Tables (all with `id uuid primary key default gen_random_uuid()`, `created_at`, `updated_at` with a trigger):

- `profiles` (id = auth.users.id, full_name, role enum `coordinator | donor`, created via trigger on auth.users insert).
- `hospitals` (name, area, location geography(Point,4326), phone).
- `donors` (full_name, phone, blood_group enum, date_of_birth, weight_kg, area, location geography, last_donation_at, is_available, reliability numeric, total_donations, preferred_language `en | ur`, user_id nullable -> profiles). Donors do not need an auth account; a donor who signs up gets linked by user_id.
- `patients` (full_name, blood_group, condition default 'thalassemia', hospital_id, transfusion_interval_days, units_per_transfusion, next_transfusion_at, guardian_name, guardian_phone).
- `blood_requests` (patient_id nullable, hospital_id, blood_group, units_needed, units_confirmed, units_donated, urgency, needed_by timestamptz, status, raw_text, parsed_by `llm | rules | form`, current_wave int, current_radius_km, wave_deadline timestamptz, created_by).
- `outreach` (request_id, donor_id, wave, status `queued | sent | accepted | declined | no_response | cancelled | donated | no_show`, score, reason, response_token text unique, token_expires_at, responded_at). Unique (request_id, donor_id).
- `messages` (outbox: donor_id, request_id, channel `simulator | whatsapp`, body, language, status `queued | sent | failed`, sent_at). This is the source of truth for every message sent.
- `agent_events` (request_id nullable, patient_id nullable, type, title, detail text, metadata jsonb). Every agent decision writes one row.
- `rotation_slots` (patient_id, scheduled_for, unit_index, primary_donor_id, backup_donor_ids uuid[], request_id nullable, status).
- `settings` (single row: demo_mode bool, auto_simulate_replies bool, accept_probability numeric default 0.4, plus the eligibility numbers).

Extensions: enable `postgis`, `pgcrypto`, `pg_cron` the way current Supabase docs specify, and schema-qualify extension types/functions (e.g. `extensions.geography`, `extensions.gen_random_bytes`) so nothing depends on search_path.

Core SQL functions (all `security definer` where needed, always `set search_path = ''`, fully schema-qualified):
- `compatible_groups(recipient blood_group) returns blood_group[]`
- `rank_donors(request_id uuid, radius_km numeric, max_count int)` returns eligible ranked donors not already contacted for this request.
- `start_wave(request_id uuid)` creates outreach rows, generates response tokens (`encode(extensions.gen_random_bytes(24),'hex')`), queues bilingual messages, sets `wave_deadline`, logs an agent event.
- `respond_to_outreach(token text, answer text)` callable by `anon`: validates token and expiry, records accept/decline, updates counts, cancels the rest when enough units are confirmed, logs events. Idempotent: a second click returns the current state without double counting.
- `agent_tick()` the heartbeat: uses `pg_try_advisory_xact_lock` so only one tick runs at a time, and `for update skip locked` on requests. Processes `new` requests (start first wave), expired waves (escalate), expired `needed_by` (mark expired), and, when `auto_simulate_replies` is on, randomly accepts/declines a few `sent` outreach rows using `accept_probability`. Also flips `queued` simulator messages to `sent`.
- `mark_donation(outreach_id uuid, outcome text)` for coordinators.
- `plan_rotation(patient_id uuid, horizon_days int)`, `open_due_rotation_requests()`.
- `reset_demo()` coordinator-only: truncates transactional tables and re-seeds demo data.

Cron (in a migration): `agent_tick()` every 20 seconds (use the seconds syntax pg_cron supports on Supabase; if not supported locally, use every minute and document it) and `open_due_rotation_requests()` daily. All agent logic runs inside Postgres, so it needs no external network call and cannot break because of missing secrets.

Realtime: add `blood_requests`, `outreach`, `messages`, `agent_events` to the `supabase_realtime` publication.

RLS (enable on every table, write explicit policies, and test them):
- Coordinators: full read/write on everything.
- Donors (logged in): read/update only their own `donors` row; read only their own `outreach` and `messages`; read hospitals.
- Donor phone numbers are never returned to non-coordinators. Use a `donors_public` view (security_invoker) exposing only first name, blood group, area for map display.
- `anon`: no table access at all; only `execute` on `respond_to_outreach` and a `get_outreach_by_token(token)` function that returns the minimum info needed for the response page (hospital name, blood group, needed_by, request status, first name).

Seed (`supabase/seed.sql`), realistic Peshawar data with approximate coordinates (label them approximate in a comment):
- Hospitals: Lady Reading Hospital, Khyber Teaching Hospital, Hayatabad Medical Complex, Northwest General Hospital, and a thalassemia center (Fatimid Foundation Peshawar).
- 80 donors across Hayatabad, University Town, Saddar, Gulbahar, Warsak Road, Ring Road, Board Bazaar, Tehkal, Dalazak Road, Charsadda Road, with a realistic blood group distribution for Pakistan (B+ and O+ most common, negatives rare) and varied `last_donation_at` so some are ineligible. Use Pakistani names and clearly fake numbers like `+92300000xxxx`.
- 6 thalassemia patients with rotation settings, 2 open blood requests in different states, and some agent history so the dashboard is not empty.
- Demo coordinator account is created by a Node script `npm run seed:users` using the admin API (`auth.admin.createUser`, email confirmed): `demo@khoonconnect.app` / `KhoonDemo#2026`. Do not insert into `auth.users` from SQL.

## 4. Edge Function: `agent-intake` (Deno, `supabase/functions/agent-intake`)

Input: `{ text: string }`. Output (validated with zod): `{ blood_group, units_needed, hospital_name, hospital_id, needed_by (ISO, Asia/Karachi aware), urgency, patient_name?, language, confidence, parsed_by }`.
- If `LLM_*` secrets exist: call the OpenAI-compatible endpoint with a strict JSON instruction and a list of known hospitals and their aliases (e.g. "LRH" = Lady Reading Hospital, "HMC" = Hayatabad Medical Complex, "KTH" = Khyber Teaching Hospital). Validate the output; on any failure use the rule parser.
- Rule parser (shared logic, also unit-tested in Vitest from a shared `lib/intake` module or duplicated with identical tests): regex for blood groups (`B-`, `B neg`, `B negative`, `b manfi`), units (`2 bottles`, `2 units`, `do bottle`), hospital aliases, relative times (`aaj`, `kal`, `today`, `tomorrow`, `subah`, `shaam`, `raat`, `10 baje`, `10am`).
- Handle CORS and return proper error JSON.
- The UI always shows the parsed result in an editable confirmation form before the request is created. Nothing is created from an unconfirmed parse.

Messages: bilingual templates in `lib/messages.ts` (English + Roman Urdu), e.g. *"Assalam o Alaikum Ahmed, B- blood ki zaroorat hai Lady Reading Hospital mein, kal 10am tak. Kya aap donate kar sakte hain? Jawab dein: {link}"*. Optional LLM personalization is allowed only if it keeps the link and facts intact; otherwise use the template.

Optional real WhatsApp: add an Edge Function `dispatch-messages` that sends `queued` messages with channel `whatsapp` through Twilio only when `TWILIO_*` secrets exist. Keep its cron wiring in `supabase/optional/enable_whatsapp_dispatch.sql`, not in the main migrations, so the core app never depends on it.

## 5. Pages and UX

Visual style: clean, trustworthy medical feel. Deep red primary (#B91C1C), neutral grays, generous spacing, mobile-first, dark mode support. App name "Khoon Connect" with a tagline "Har boond, waqt par" (Every drop, on time). Bilingual labels where natural.

- `/` Landing: problem, how the agent works (4-step diagram), live counters (donors, requests fulfilled, average time to confirm) read via a public stats function, CTA to log in, and a "Try the demo" button that signs in as the demo coordinator.
- `/login`, `/signup`: signup lets someone register as a **donor** (with blood group, DOB, weight, area picked on a map or from a list). Coordinator signup requires `COORDINATOR_INVITE_CODE` env.
- `/dashboard` (coordinator): stat cards, open requests table with status badges, a Leaflet map of hospitals and masked donor dots, a `needs_human` alert banner, and the **Agent Activity Feed** updating live via Realtime.
- `/requests/new`: large free-text box ("Paste the WhatsApp message"), Parse button calls `agent-intake`, then an editable confirmation form, then create.
- `/requests/[id]`: live timeline of agent events, wave-by-wave outreach table (status, score, reason), countdown to next escalation, progress bar of units confirmed/donated, buttons "Mark donated" / "No show", "Cancel request", and "Run agent now" (calls `agent_tick` via RPC).
- `/patients` and `/patients/[id]`: patient list, rotation calendar for the next 120 days with primary and backup donors, buttons "Plan rotation" and "Trigger next transfusion now".
- `/donors` (coordinator): searchable, filterable table (group, area, eligible now).
- `/me` (donor): eligibility countdown ("You can donate again in 23 days"), availability toggle, donation history, impact message.
- `/r/[token]` (public, no login): bilingual card with request details and big Accept / Decline buttons, calls `respond_to_outreach`, then a thank-you or "already filled, thank you" state. Handles invalid/expired tokens gracefully.
- `/simulator` (coordinator): a grid of phone-style cards, one per donor who has messages, showing their inbox live via Realtime, each message with working Accept / Decline buttons that use the real token flow. This makes the stage demo work without WhatsApp.
- `/demo` (coordinator): toggles for demo mode and auto-simulated replies, accept probability slider, "Reset demo data" button (with confirm dialog), and a "Run scripted demo" button that creates a critical B- request at Lady Reading Hospital so the audience can watch the agent escalate and confirm.

Every page needs loading states, empty states, error boundaries (`error.tsx`), a `not-found.tsx`, toast feedback for actions, and accessible forms (labels, focus states, keyboard navigation). Times always display in Asia/Karachi.

## 6. Project structure and quality bar

```
app/                 routes (App Router)
components/          ui (shadcn) + feature components
lib/                 supabase clients (browser, server, admin), domain logic (compatibility, eligibility, scoring, intake rules, messages, time), types
supabase/migrations  SQL migrations (ordered, idempotent where possible)
supabase/functions   agent-intake, dispatch-messages
supabase/seed.sql
supabase/tests       pgTAP tests for key SQL functions (compatibility, rank_donors eligibility, respond_to_outreach idempotency, wave escalation, RLS)
scripts/             seed-users.ts
tests/               vitest unit tests, playwright e2e
```

- Generate DB types with the Supabase CLI into `lib/database.types.ts` and use them everywhere. No `any`.
- Validate all user input with zod on the server.
- Never expose the secret/service key to the browser. Admin client only in server-only modules (`import 'server-only'`).
- Scripts in package.json: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:e2e`, `db:reset`, `db:types`, `seed:users`, `verify` (runs lint, typecheck, test, build in order).
- `.env.example` documenting every variable. `.gitignore` covers `.env*` (except example), `node_modules`, `.next`, `supabase/.temp`.

## 7. Verification loop (mandatory before pushing)

Run and fix until everything is green. Do not claim success for anything you did not actually run.

1. `npm install` with no peer dependency errors left unresolved.
2. If Docker is available: `npx supabase start`, `npx supabase db reset` (migrations + seed apply cleanly), `npx supabase test db` (pgTAP passes), `npm run db:types`, `npm run seed:users`, and serve the edge function locally to test it with and without LLM env vars.
3. If Docker is not available but `SUPABASE_ACCESS_TOKEN` and `SUPABASE_PROJECT_REF` are set: link and `db push` to that project and run the same checks against it. If neither is possible, still run every non-database check and list exactly what could not be verified in the final report.
4. `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` all pass with zero errors and zero type errors.
5. Run the app and do a scripted smoke test (Playwright): log in as demo coordinator, create a request from free text, confirm the parse, run the agent, accept from the simulator, see the request become `confirmed`, mark donated, see `fulfilled`.
6. Manually verify the escalation path: with auto-replies off, let a wave time out in demo mode and confirm wave 2 starts with a larger radius and an agent event explains why.

## 8. Documentation

- `README.md`: pitch, problem in Peshawar, a mermaid architecture diagram, the agent loop explained, which Supabase features are used and why (Postgres + PostGIS, RLS, Realtime, Edge Functions, pg_cron, Auth), screenshots section, local setup in numbered steps, environment variables, deployment (Vercel for Next.js, Supabase cloud: `supabase link`, `supabase db push`, `supabase functions deploy agent-intake`, set function secrets), demo script for judges (2 minutes), and future work (real WhatsApp Business API, blood bank inventory sync, Urdu voice notes).
- `DECISIONS.md`: every assumption you made.
- `LICENSE`: MIT.

## 9. Git and GitHub

1. `git init` if needed, use branch `main`, make clean, meaningful commits as you go (e.g. "feat: database schema and RLS", "feat: agent tick and escalation", "feat: simulator and demo controls", "test: unit and pgTAP tests", "docs: README").
2. Push:
   - If a remote is already configured, push `main` to it.
   - Else if `gh` is installed and authenticated, run `gh repo create khoon-connect --public --source=. --remote=origin --push` with description "Agentic blood donor coordination for Peshawar, built on Supabase".
   - Else stop at a clean committed state and print the exact commands the user should run.
3. Never commit secrets. Run `git grep -nE "sb_secret_|service_role|LLM_API_KEY=.+"` before pushing and make sure only `.env.example` placeholders match.

## 10. Final report

When done, print: what was built, how to run it locally in 5 commands, the demo login, results of every check from section 7 (pass/fail/not run and why), and the GitHub URL.