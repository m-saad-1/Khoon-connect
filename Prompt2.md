# Khoon Connect: Complete Demo Build Prompt and Walkthrough (frontend only, no backend)

Paste this whole file to your coding agent (Codex, Claude Code, etc.) as the task. It also works as project documentation. Part A is the build prompt. Part B is the presenter walkthrough for the hackathon.

---

# PART A: BUILD PROMPT

You are a senior frontend engineer and product designer. Build the complete, polished, fully working **demo version of Khoon Connect**: an agentic blood donor coordination platform for Peshawar, Pakistan. Work autonomously from start to finish. Do not ask questions; record every assumption in `docs/DECISIONS.md`.

## 0. Mission and non-negotiables

1. **No backend.** No Supabase, no API calls, no servers. Everything runs in the browser. The "agent" is a deterministic simulation engine that runs client-side.
2. **Every module must be complete and clickable.** No placeholder pages, no dead buttons, no "coming soon", no lorem ipsum, no TODO comments. If a button exists, it works.
3. **It must feel real.** Live activity feed, donor phone simulator, countdown timers, escalating waves, map, rotation calendar. A judge should be able to use it without explanation.
4. **It must never break on stage.** Handle empty states, corrupt saved data, multiple tabs, page refresh in the middle of a demo, offline Wi-Fi, and mobile screens. One click ("Reset demo") must always restore a clean, working state.
5. **Honest labeling.** A permanent slim banner: "Demo with fictional sample data. Messages are simulated. No real donors are contacted." All phone numbers are clearly fake (`+92 300 0000xxx`).
6. **Backend-ready.** Structure the code so a Supabase backend can replace the local data layer later without rewriting the UI or the rules (see section 3 and Part A, section 15).
7. **Design principle to show in the UI and docs:** "AI for language, fixed rules for medical safety." In this demo the language parsing is a rule-based parser (no LLM key needed); compatibility, eligibility, ranking and escalation are deterministic and unit-tested.

## 1. Context: what already exists

The current deployed site is https://khoon-connect.vercel.app/ . It is a local-only demo with navigation: Home, Overview, Requests, Donors, Patients, Simulator, Settings. It has a landing page with three cards (donor profile, patient profile, coordinator workspace), a "fictional sample data" notice, and saves profiles in the browser.

- If a repository for it exists in the working directory, inspect it first (`ls`, `package.json`, routes) and **extend or refactor it** to meet this spec, keeping the visual identity (deep red `#B91C1C`, tagline "Har boond, waqt par", Peshawar).
- If no repository exists, create a new one named `khoon-connect` using the stack below.

## 2. Stack and setup

- **Vite + React 18 + TypeScript (strict) + Tailwind CSS + React Router (BrowserRouter)**.
- State: **Zustand** (with a custom persistence layer, see section 3). Forms: **react-hook-form + zod**. Icons: **lucide-react**. Dates: **date-fns** and **date-fns-tz** (all display in `Asia/Karachi`). Map: **Leaflet + react-leaflet**. Tests: **Vitest + Testing Library**, plus one **Playwright** smoke test.
- **No runtime CDN dependencies** except map tiles. Bundle fonts locally with `@fontsource/inter` and `@fontsource/space-grotesk`. Icons and images are local.
- Add `vercel.json` with an SPA rewrite (`{"rewrites":[{"source":"/(.*)","destination":"/index.html"}]}`) so refreshing `/requests/abc` or opening `/r/<token>` never 404s.
- Scripts: `dev`, `build`, `preview`, `lint`, `typecheck`, `test`, `test:e2e`, `verify` (lint, typecheck, test, build in order).
- Before coding, check `node -v` (Node 20+) and the installed package versions, and follow the current docs of each library.
- `.gitignore` standard. MIT `LICENSE`.

## 3. Architecture

```
src/
  domain/        pure TypeScript, no React, fully unit-tested
    types.ts  compatibility.ts  eligibility.ts  ranking.ts  engine.ts
    intake.ts  messages.ts  rotation.ts  stateMachine.ts  geo.ts  prng.ts  time.ts
  data/
    repository.ts      interface DataStore (the seam for a future backend)
    localStore.ts      localStorage implementation + migrations + cross-tab sync
    seed.ts            demo data generator (deterministic)
  engine/
    clock.ts           virtual clock
    runner.ts          tick loop + leader-tab election
  store/               Zustand store wiring repository + engine
  features/            one folder per module (UI + hooks)
  components/          shared UI (Badge, StatCard, EmptyState, ConfirmDialog, Toast, PhoneFrame, MapView, ...)
  tour/                guided tour engine and step definitions
docs/                  README, MODULES.md, WALKTHROUGH.md, ARCHITECTURE.md, DECISIONS.md
```

**Rules of the architecture**
- `domain/` and `engine` functions are **pure**: `step(state, nowISO) => { state, events }`. No `Date.now()` inside; time is always passed in. This makes tests deterministic.
- **Virtual clock:** the demo has its own clock so waves that take "10 minutes" can play out in seconds. State holds `clock = { nowISO, speed, running }`. Speeds: 1x, 10x, 60x, 300x. Default 60x. The runner ticks every real 1000 ms and advances virtual time by `speed` seconds, then calls `engine.step`. The virtual clock **resets to today 10:30 Asia/Karachi** on "Reset demo" (never the real wall clock), so quiet hours cannot accidentally block a demo run at night.
- **Persistence:** one JSON blob under key `khoon-connect:v1` in `localStorage`, wrapped in try/catch. Include a `schemaVersion` and migration function. If parsing fails or the shape is invalid (zod), show a toast "Saved demo data was damaged, restoring sample data" and reseed. If `localStorage` throws (private mode), fall back to in-memory state and show a small notice. Save is debounced (300 ms) and also on `beforeunload`.
- **Multi-tab:** use the `storage` event and `BroadcastChannel` so every open tab re-renders when state changes. **Only one tab runs the engine**: leader election by a `khoon-connect:leader` key with a heartbeat every 2 s; a tab takes over if the heartbeat is older than 6 s. The public response page `/r/:token` and the simulator work in a second tab of the same browser.
- **Determinism:** a seeded PRNG (`mulberry32`) stored in settings (`seed`) drives all random behavior (donor replies, delays). Same seed gives the same demo.
- **Repository seam:** UI never touches `localStorage` directly; it uses the store, which uses `DataStore`. A later `SupabaseStore` implements the same interface.

## 4. Domain rules (implement exactly, unit-test all)

### 4.1 Blood compatibility (recipient to allowed donor groups)
| Recipient | Can receive from |
|---|---|
| O- | O- |
| O+ | O+, O- |
| A- | A-, O- |
| A+ | A+, A-, O+, O- |
| B- | B-, O- |
| B+ | B+, B-, O+, O- |
| AB- | AB-, A-, B-, O- |
| AB+ | all eight |

Exact group matches rank above compatible ones.

### 4.2 Donor eligibility (all values configurable in Settings, defaults below)
- Age 18 to 60 inclusive, weight at least 50 kg.
- At least **90 days** since last donation (day 90 counts as eligible, day 89 does not).
- `isAvailable = true` and not paused.
- Not contacted for another request in the last **7 days**, unless the request urgency is `critical`.
- Quiet hours **22:00 to 08:00** (virtual time, Asia/Karachi): non-critical requests do not contact donors; the wave is delayed to 08:00 and the activity feed says so. Toggle in Settings ("Respect quiet hours", default on).
- Not already contacted for this same request.

### 4.3 Ranking score, 0 to 100
`score = exact(30) + distance(30) + reliability(20) + rest(10) + freshness(10)`
- `exact`: 30 if exact group match else 0.
- `distance`: `30 * max(0, 1 - km_to_hospital / radius_km)` (haversine).
- `reliability`: `20 * reliability` (0 to 1).
- `rest`: `10 * min(1, max(0, daysSinceDonation - 90) / 90)` (never donated counts as full 10).
- `freshness`: `10 * min(1, daysSinceLastContact / 30)` (never contacted counts as full 10).
Round to integer. Store a human-readable `reason` per outreach, for example: `Exact B- match, 2.4 km away, reliable donor (82%), last donated 140 days ago`. Sort by score descending, ties by shorter distance, then name.

### 4.4 Waves and escalation
- Urgency from time left until `neededBy`: `critical` (6 hours or less), `urgent` (6 to 24 hours), `scheduled` (more than 24 hours).
- Radius tiers: **5, 10, 20, 40 km, then whole city**.
- Wave size: `min(unitsNeeded * 3, 8)`.
- Wave timeout (virtual time): critical 10 min, urgent 30 min, scheduled 2 h.
- Wave 1 starts at the smallest tier that has at least one eligible donor. When a wave times out without enough confirmations: mark still-pending outreach `no_response`, log the reason, then start the next wave. Stay in the same tier if eligible donors remain in it, otherwise move to the next tier.
- When `unitsConfirmed >= unitsNeeded`: set request `confirmed`, cancel all still-pending outreach, queue a polite "no longer needed, thank you" message to those donors.
- If every tier is exhausted with no donors left: set `needs_human`, log it, show a red banner on Overview.
- Coordinator marks each accepted donor `donated` or `no_show`. When `unitsDonated >= unitsNeeded`: `fulfilled`. If a donor is `no_show` and units are short again: request returns to `outreach`, a new wave starts automatically for the missing units, and the feed explains why.

### 4.5 Request state machine
`new -> matching -> outreach -> confirmed -> fulfilled`, plus `needs_human`, `expired`, `cancelled`.
Allowed transitions live in one table in `stateMachine.ts`; any other transition throws and is covered by tests. Also allowed: `needs_human -> outreach` (coordinator widens search or retries), `confirmed -> outreach` (a no-show), any non-terminal state `-> cancelled`. `fulfilled`, `expired`, `cancelled` are terminal. `expired` is set when `neededBy` has passed while the request is `new`, `matching`, `outreach` or `needs_human`. A `confirmed` request past `neededBy` stays `confirmed` and shows an "Overdue" badge.

### 4.6 Reliability
Starts at 0.5. `reliability = (donatedCount + 2) / (acceptedCount + 4)`, recomputed whenever a donor accepts, donates or no-shows.

### 4.7 Thalassemia rotation planner
`planRotation(patient, donors, now, horizonDays = 120)`:
- Generate transfusion slots from `nextTransfusionAt`, every `transfusionIntervalDays`, within the horizon.
- For each slot and each unit: assign **1 primary + 2 backups**, compatible group, eligible **on the slot date** (90-day rule projected forward, and the donor is not assigned to another slot within 90 days before or after), chosen round-robin by fewest assignments so load is spread fairly. Prefer exact group matches.
- If not enough donors: mark the slot `at_risk` with a reason ("Only 1 eligible donor for 2 units on 14 Jan") and show a red badge.
- 3 days before a slot (virtual time), the engine opens a `scheduled` request automatically, with the assigned donors (primaries and backups) as wave 1, then normal ranking for later waves.
- A "Trigger next transfusion now" button opens that request immediately (for the demo).

## 5. Data model (TypeScript)

```ts
type BloodGroup = 'O-'|'O+'|'A-'|'A+'|'B-'|'B+'|'AB-'|'AB+';
type Urgency = 'critical'|'urgent'|'scheduled';
type RequestStatus = 'new'|'matching'|'outreach'|'confirmed'|'fulfilled'|'needs_human'|'expired'|'cancelled';
type OutreachStatus = 'queued'|'sent'|'accepted'|'declined'|'no_response'|'cancelled'|'donated'|'no_show';

interface Donor { id; fullName; phone; bloodGroup; dateOfBirth; weightKg; area; lat; lng; lastDonationAt: string|null;
  isAvailable: boolean; reliability: number; acceptedCount: number; donatedCount: number; noShowCount: number;
  preferredLanguage: 'en'|'ur'; createdAt; }
interface Hospital { id; name; shortName; aliases: string[]; area; lat; lng; phone }
interface Patient { id; fullName; bloodGroup; condition: string; hospitalId; transfusionIntervalDays; unitsPerTransfusion;
  nextTransfusionAt; guardianName; guardianPhone; area; createdAt }
interface BloodRequest { id; patientId: string|null; requesterName; hospitalId; bloodGroup; unitsNeeded; unitsConfirmed; unitsDonated;
  urgency; neededBy; status; rawText: string|null; parsedBy: 'rules'|'form'|'rotation'|'scripted'; currentWave; currentRadiusKm;
  waveDeadline: string|null; delayedUntil: string|null; createdAt; confirmedAt: string|null; fulfilledAt: string|null }
interface Outreach { id; requestId; donorId; wave; status; score; reason; token; plannedReply: {at: string, answer:'accepted'|'declined'}|null;
  sentAt; respondedAt }
interface Message { id; donorId; requestId; outreachId|null; kind: 'request'|'thanks'|'cancelled'|'reminder'; language; body; link: string|null; createdAt; status: 'sent'; }
interface AgentEvent { id; at; requestId|null; patientId|null; type; title; detail; level: 'info'|'success'|'warning'|'danger' }
interface RotationSlot { id; patientId; scheduledFor; unitIndex; primaryDonorId|null; backupDonorIds: string[]; requestId|null; status: 'planned'|'requested'|'done'|'at_risk'; note? }
interface Settings { seed; demoSpeed; autoSimulateReplies: boolean; acceptProbability: number; scenario: 'natural'|'guaranteed_escalation'|'everyone_accepts'|'nobody_replies';
  respectQuietHours: boolean; minDaysBetweenDonations: number; minAge; maxAge; minWeightKg; contactCooldownDays; uiLanguage: 'en'|'ur' }
```
Use stable, readable ids (`don_001`, `req_1042`). Everything serializable.

## 6. Seed data (deterministic, `seed.ts`, comment that coordinates are approximate)

- **Hospitals (5):** Lady Reading Hospital (LRH), Khyber Teaching Hospital (KTH), Hayatabad Medical Complex (HMC), Northwest General Hospital (NWGH), Fatimid Foundation Peshawar (thalassemia centre). Use approximate Peshawar coordinates and add a code comment that the user should verify them. Include aliases for the parser (for example "lrh", "lady reading", "khyber teaching", "kth", "hmc", "hayatabad medical").
- **Areas with centroid coordinates (approximate):** Hayatabad, University Town, Saddar, Gulbahar, Warsak Road, Ring Road, Board Bazaar, Tehkal, Dalazak Road, Charsadda Road. Donor coordinates are a centroid plus a small seeded jitter.
- **Donors: 60.** Pakistani names. Blood group distribution roughly like Pakistan: B+ 32%, O+ 26%, A+ 19%, AB+ 8%, B- 4%, O- 4%, A- 4%, AB- 3%. Make sure there are at least 4 donors of every group, and at least 6 B-compatible donors (B-, O-) within 10 km of LRH, so the headline demo works. Vary `lastDonationAt` so about 25% are not yet eligible, 10% unavailable, and a few have low weight or age edge cases. Varied reliability (0.3 to 0.95) and counts. Phones `+92 300 0000001` style.
- **Patients: 6** thalassemia patients with different groups, hospitals (mostly the Fatimid centre), intervals (14 to 28 days), units (1 to 2), and next transfusion dates spread over the next 3 weeks.
- **Pre-existing history:** 3 closed requests (fulfilled, expired, cancelled), 1 open request in `outreach` with some accepted donors, and about 30 agent events, so Overview is never empty on first load. Rotation is already planned for all 6 patients.
- Provide `createSeed(seed: number, nowISO: string): AppState` as a pure function used by "Reset demo".

## 7. Modules (build all of them)

Navigation (top bar on desktop, drawer on mobile): **Home, Overview, Requests, Donors, Patients, Simulator, Settings**, plus a **role switcher** (Coordinator, Donor, Family) and a **"Take the tour"** button. The role switcher changes the visible navigation and what data is shown; no passwords in the demo. Show a toast "Viewing as Coordinator".

### M1. Home (`/`)
Hero ("A blood donor is closer than you think"), live counters from the store (donors registered, requests fulfilled, average time to confirm), a 4-step "How the agent works" diagram (animated, CSS only), three role cards (Donor, Family or patient, Coordinator), the "Take the tour" and "Run the 2-minute demo" buttons, and the honest demo banner.

### M2. Register as donor (`/register/donor`)
Fields: full name, phone, blood group, date of birth, weight, area (select) with a small map to fine-tune location (marker draggable; map failure falls back to the area centroid), last donation date (optional), available now toggle, preferred language, consent checkbox. Validation with clear messages: phone is normalized to `+92 3XX XXXXXXX` (accept `03XX...`, `+923XX...`, `923XX...`), duplicate phone is rejected, age under 18 or over 60 or weight under 50 shows a kind explanation and does **not** register. On success: toast, redirect to the donor portal as that donor, and an agent event "New donor joined: A+ in Hayatabad". Newly registered donors immediately appear in matching.

### M3. Register patient (`/register/patient`)
Fields: patient name, blood group, condition (default thalassemia), hospital, transfusion interval (7 to 60 days), units per transfusion (1 to 3), next transfusion date, guardian name and phone, area. On save: offer "Plan donor rotation now" (default on) which runs the planner and shows the generated calendar.

### M4. Coordinator Overview (`/overview`)
Stat cards (open requests, donors eligible right now, units confirmed today, average time to confirm in virtual minutes). A red **needs_human banner** with a "Review" button. Open requests table with status badges, units progress and a live "next escalation in 04:32" countdown. A **Leaflet map** with hospitals, donor dots (colored by group family, dimmed if ineligible) and the active request's radius circle; if tiles fail to load, the markers and labels still render on a neutral background with a small "Map tiles unavailable offline" note. The **Agent Activity Feed**, newest first, colored by level, with relative virtual time, auto-updating each tick; filter by request.

### M5. New request (`/requests/new`)
Big text area: "Paste the WhatsApp message". Example chips fill it in one click. **Parse** runs the rule-based parser (section 8), then an **editable confirmation form** shows each field with a confidence tag (parsed, guessed, missing). Missing or ambiguous fields are highlighted and block submit with a clear message. Nothing is created from an unconfirmed parse. Also supports a manual form path (no text). Submit creates the request (`parsedBy: 'rules'`), toast, redirect to the request detail where the agent starts within one tick.

### M6. Requests list (`/requests`) and detail (`/requests/:id`)
List: tabs (Active, Needs attention, Closed), search, sorting, status and urgency badges. Detail page:
- Header with patient or requester, hospital, group, units, needed by, urgency, status stepper.
- **Progress bar** of units confirmed and donated; **countdown** to the next escalation; a clear "Why is the agent waiting?" explanation line.
- **Wave table:** per wave, donors with status chip, score, reason, sent time, reply time. Expand a wave to see the full ranking including skipped donors and why they were skipped (for example "Skipped: donated 41 days ago").
- **Event timeline** for this request.
- Actions: **Run agent now** (forces one engine step), **Mark donated**, **Mark no-show**, **Cancel request** (confirm dialog), **Retry with wider area** (for `needs_human`), **Open donor simulator**, **Copy request summary**.
- Every action updates the feed and shows a toast. Disabled actions show a tooltip explaining why.

### M7. Donors (`/donors`)
Searchable, filterable table (group, area, eligible now, available). Columns: name, group, area, last donation, eligible in X days, reliability bar, total donations. Click a row for a drawer with full history (offers, replies, donations) and edit controls (toggle availability, edit last donation date, remove donor with confirm). "Add donor" opens the registration form in a dialog.

### M8. Patients (`/patients`) and rotation (`/patients/:id`)
List cards with next transfusion countdown and rotation health (green, amber, red). Detail: profile, edit form, **rotation calendar** for the next 120 days (month grid plus a list view toggle) showing each slot with primary and backup donors, at-risk slots in red with the reason. Buttons: **Plan rotation** (re-run, with a diff summary of what changed), **Trigger next transfusion now**, **Swap primary donor** (pick from eligible backups), **Mark slot done**.

### M9. Simulator (`/simulator`)
A grid of **phone frames**, one per donor that has received messages (most recent first, search box). Each phone shows a chat-style inbox in the donor's language. Every request message has working **Accept** and **Decline** buttons that call the same `respondToOutreach` function as the public link. After answering, the buttons are replaced by "You accepted" or "You declined" and the phone shows the confirmation reply. "No longer needed" and "thank you" messages appear when the agent cancels. A header toggle: **Auto-reply** (the simulated donors answer on their own) versus **Manual** (you answer from the phones).

### M10. Public response page (`/r/:token`)
No navigation chrome. Bilingual card (English and Roman Urdu together): hospital, blood group, units, needed by, large Accept and Decline buttons. States: valid, already answered (idempotent, shows current answer), request already filled ("Blood mil gaya, shukriya"), cancelled, expired token, unknown token. If the token is unknown because the demo data lives in another browser, show: "This demo link only works in the browser where the demo is running." Accepting again never double counts.

### M11. Donor portal (`/donor`)
Pick "which donor am I" (the role switcher offers a donor list). Shows: eligibility card with countdown ("You can donate again in 23 days" or "You are eligible now"), availability toggle, incoming requests with Accept and Decline, donation history, an impact line ("Your donations could help up to 3 patients"), edit profile.

### M12. Family portal (`/family`)
Pick "which family am I" (a patient's guardian) or register a patient. Shows the patient's upcoming transfusions and rotation status; a **Request blood now** form (simple, same parser available); and a **live request tracker**: "7 donors contacted, 1 confirmed, searching 10 km". **Privacy demo:** donor phone numbers are hidden (masked) until a donor has accepted, then first name, area and phone are revealed. Family can cancel their own request.

### M13. Settings and Demo Control (`/settings`)
- **Clock:** pause or resume, speed (1x, 10x, 60x, 300x), **+10 min** and **+1 hour** time jump buttons, current virtual time shown in PKT.
- **Scenario** selector: *Natural*, *Guaranteed escalation* (wave 1 nobody replies, wave 2 top donors accept; best for judges), *Everyone accepts quickly*, *Nobody replies* (ends in `needs_human`).
- Accept probability slider, auto-simulate replies toggle, quiet hours toggle, eligibility numbers (min gap days, age range, weight, cooldown).
- Language: UI English or Roman Urdu labels for key screens (nav, buttons, status names).
- **Run scripted demo** (see section 9), **Reset demo data** (confirm dialog), **Export state (JSON download)** and **Import state** (validated with zod; a bad file shows an error and changes nothing).
- A "System health" box: leader tab yes or no, last tick time, storage used, schema version. Helps debug on stage.

### M14. Guided tour (see section 9) and 404 page
A friendly not-found page with links home. A global error boundary with a "Reset demo data" button.

## 8. Rule-based request parser (`intake.ts`)

Input: free text in English, Urdu written in Roman letters, or a mix. Output: `{ bloodGroup, units, hospitalId, neededBy, urgency, confidence per field, warnings[] }`.

- **Blood group:** `A+`, `A pos`, `A positive`, `A musbat`; `B-`, `B neg`, `B negative`, `B manfi`; `AB+`; `O-`. Case-insensitive. A bare "O" or "B" with no sign: flag as missing sign, do not guess.
- **Units:** digits plus `bottle(s)`, `unit(s)`, `bag(s)`, `pint(s)`; Roman Urdu number words `ek, do, teen, char, paanch` before those nouns. Default 1, marked "guessed".
- **Hospital:** match against names and aliases from seed data. Unknown: flag as missing.
- **Day:** `aaj`/`today`, `kal`/`tomorrow` (assume tomorrow and show the interpreted date in the confirmation), `parson` (day after tomorrow), weekday names.
- **Time:** `10 baje`, `10am`, `10:30 pm`, `22:00`. Day-part words: `subah` = AM (default 8 to 11), `dopahar` = around noon to 3 PM, `shaam` = PM 4 to 7, `raat` = PM 8 to 11. "Raat 8 baje" = 20:00. If no time: default to 6 hours ahead, marked "guessed". If the resulting time is in the past, flag it and ask the user to fix it.
- **Urgency:** computed from `neededBy` minus the virtual now, plus keywords (`urgent`, `emergency`, `foran`, `abhi`) that force at least `urgent`.
- Never throw. Always return a result plus warnings.

Must pass these cases (add them as unit tests):
1. `B- chahiye, Lady Reading Hospital, kal subah 10 baje, 2 bottles` gives B-, 2, LRH, tomorrow 10:00.
2. `urgent O positive 1 unit HMC aaj shaam 6 baje` gives O+, 1, HMC, today 18:00, at least urgent.
3. `Need AB neg blood at KTH tomorrow 9am 3 units` gives AB-, 3, KTH, tomorrow 09:00.
4. `A+ do bottle northwest general aaj raat 8 baje` gives A+, 2, NWGH, today 20:00.
5. `b manfi 1 bag lrh kal` gives B-, 1, LRH, tomorrow, time guessed.
6. `O chahiye LRH aaj` flags the missing sign.
7. `blood chahiye` gives warnings for group, hospital and time.
8. `A+ 2 units fatimid foundation parson dopahar` gives A+, 2, Fatimid, day after tomorrow around 12:00.

## 9. Guided tour and scripted demo

### Guided tour (custom overlay, no heavy library)
Highlight the target element (via `data-tour="..."`), dim the rest, show a card with Back, Next and Skip, keyboard support (arrows, Esc), and **navigate to the right route** per step. It works on mobile (card docks to the bottom). It remembers whether it was completed, and "Take the tour" restarts it any time. Steps (about 12):
1. Welcome and the demo banner (all data is fictional).
2. Home: the three roles.
3. Register a donor (opens the form, shows validation).
4. Register a patient and the planned rotation.
5. Overview: stats, map, activity feed.
6. New request: paste the sample WhatsApp text and Parse.
7. Confirm the parsed fields and create the request.
8. Request detail: wave 1 donors and scores.
9. Simulator: the phones receive messages.
10. Escalation: nobody replied, the agent widens the search by itself.
11. Accept from a phone: request becomes confirmed, others get a thank-you.
12. Mark donated: request fulfilled, donor's eligibility countdown starts.
13. Patients: rotation calendar and "Trigger next transfusion now".
14. Settings: scenarios, time controls, reset.

### Scripted demo ("Run the 2-minute demo" button)
One click: resets data, sets scenario to *Guaranteed escalation*, speed 60x, creates a **critical B- request, 2 units, Lady Reading Hospital, needed in 5 hours**, and navigates to its detail page. Then the engine plays out naturally: wave 1 (8 donors, nobody replies, about 10 virtual minutes = 10 real seconds), wave 2 at a wider radius where the top 2 donors accept, request `confirmed`, remaining donors get "thank you", and a banner offers "Mark both donated". It must work every time, including right after a page refresh.

## 10. Simulated messaging details

- Message templates in English and Roman Urdu (`messages.ts`), chosen by the donor's `preferredLanguage`. Example: `Assalam o Alaikum Ahmed, B- blood ki zaroorat hai Lady Reading Hospital mein, kal 10:00 AM tak (2 bottles). Kya aap donate kar sakte hain? Jawab dein: {link}`.
- Kinds: request, thanks (after accept), no longer needed, reminder (30 virtual minutes before `neededBy` for confirmed donors).
- `link` is `${location.origin}/r/${token}`. Tokens are 24 hex characters from `crypto.getRandomValues` (fallback to the seeded PRNG).
- Planned replies: when a message is sent, if auto-reply is on, the engine pre-computes `plannedReply` using the seeded PRNG and scenario. 80 percent of donors reply, delays by urgency (critical 1 to 6 virtual min, urgent 3 to 20, scheduled 10 to 90), accept chance `clamp(acceptProbability * (0.6 + 0.8 * reliability), 0.05, 0.95)`. Scenario *Guaranteed escalation*: wave 1 has no planned replies; from wave 2 the top `unitsNeeded` donors accept within 20 to 40 virtual seconds. *Everyone accepts quickly*: all reply accept within 10 to 40 virtual seconds. *Nobody replies*: no planned replies at all.
- Manual answers from the simulator or the public page always work, even in auto mode, and cancel that outreach's planned reply.

## 11. UX and quality bar

- Visual style: clean, trustworthy, medical. Deep red primary `#B91C1C`, warm neutrals, generous spacing, mobile-first, light and dark mode. Status badges always carry text, never color alone.
- Every page has: loading skeleton where relevant, empty state with a helpful action, error boundary, toasts for every action, focus states, labels on all inputs, keyboard navigation, `aria-live` for the activity feed and toasts, 4.5:1 contrast.
- Responsive from 360 px wide. Tables become cards on mobile. The simulator becomes a swipeable single phone.
- All times shown in Asia/Karachi, 12-hour format with AM/PM, and relative text ("in 4 min", "2 days ago") computed from the **virtual** clock.
- Performance: engine step is O(donors x requests), fine for this size; memoize selectors; do not re-render the whole app each tick; the map updates markers imperatively.
- No console errors or warnings in a normal session. No `any`. No unused code.
- Easter-egg-free, no external trackers, no analytics.

## 12. Testing and verification (mandatory, do not claim what you did not run)

**Unit tests (Vitest), at minimum:**
- Compatibility: all 8 recipients, exact-first ordering.
- Eligibility boundaries: day 89 vs 90, age 17/18/60/61, weight 49/50, unavailable, cooldown 6 vs 7 days, critical bypass, quiet hours (21:59, 22:00, 07:59, 08:00), already contacted for this request.
- Ranking: score components, tie-breaks, reason string.
- Engine: wave sizing for 1, 2, 3, 4 units; timeout escalation; tier expansion; same-tier continuation; `needs_human` when exhausted; confirm cancels others and queues thank-you messages; no-show reopens the request; expiry; idempotent `respondToOutreach` (double accept counts once; accept after filled returns "already filled"); quiet hours delay.
- State machine: every allowed transition passes, every other throws.
- Rotation: fair spread (no donor assigned twice within 90 days), at-risk detection, re-plan diff.
- Intake: the 8 cases in section 8 plus garbage input never throws.
- Persistence: corrupt JSON recovers, migration works, import validation rejects bad files.
- Determinism: same seed and same inputs give identical event logs.

**Integration/E2E (Playwright, one smoke test, skip gracefully if the browser cannot install and report it):** run the scripted demo end to end: reset, create the B- request from the sample text, watch wave 1 time out, wave 2 accept, status `confirmed`, mark both donated, status `fulfilled`, refresh the page mid-flow and confirm the state and clock survived.

**Manual checks to perform and report:** two tabs open (coordinator and simulator) stay in sync; `/r/<token>` works in a second tab; refresh during a countdown; offline mode (map shows fallback, app still works); mobile 390 px layout; dark mode; Reset demo from every page.

Run `npm run verify` and fix everything until lint, typecheck, tests and build all pass with zero errors and zero warnings. Then run `npm run preview` and click through the full walkthrough in Part B yourself.

## 13. Documentation to produce

- `README.md`: pitch, screenshots placeholder section, features, how the simulated agent works, run instructions (`npm i`, `npm run dev`), demo script link, tech stack, limitations (demo only, data lives in this browser), backend roadmap.
- `docs/MODULES.md`: for each module M1 to M14: purpose, route, what the user sees, how it works under the hood, edge cases.
- `docs/WALKTHROUGH.md`: Part B of this file, adapted to the final UI wording.
- `docs/ARCHITECTURE.md`: layers, the virtual clock, engine step order, persistence and multi-tab design, the `DataStore` seam, a mermaid diagram.
- `docs/DECISIONS.md`: every assumption you made.

## 14. Deployment and git

- Vercel: framework preset Vite, build `npm run build`, output `dist`, with the SPA rewrite from `vercel.json`.
- Git: branch `main`, meaningful commits (`feat: domain rules and engine`, `feat: simulator and public response page`, `feat: guided tour`, `test: engine and intake`, `docs: walkthrough`). If a remote exists, push; else if `gh` is authenticated, create the repo `khoon-connect` and push; else stop at clean commits and print the commands. Never commit secrets (there should be none).

## 15. Phase 2: backend mapping (document only, do not build)

Add to `docs/ARCHITECTURE.md` a table showing how each local piece maps to Supabase later:
| Demo piece | Later (Supabase) |
|---|---|
| `DataStore` / `localStore` | `SupabaseStore` using supabase-js |
| Virtual clock + `engine.step` tick | `agent_tick()` in Postgres scheduled with `pg_cron` |
| Seeded planned replies | Real donor replies via the public response page / WhatsApp |
| Rule-based intake parser | Edge Function with LLM plus the same rule parser as fallback |
| Cross-tab sync | Realtime `postgres_changes` |
| Role switcher | Supabase Auth plus RLS policies |
| Haversine in JS | PostGIS `ST_DWithin` |
The domain rules in `src/domain` stay the source of truth and are ported to SQL with the same unit-test cases as pgTAP tests.

## 16. Definition of done

- [ ] All 14 modules exist, are reachable from navigation, and work with no dead buttons.
- [ ] "Run the 2-minute demo" works from a fresh load and after a refresh, every time.
- [ ] Reset demo restores a clean state from any page, including after corrupted storage.
- [ ] Two tabs stay in sync and only one runs the engine.
- [ ] `/r/:token` handles valid, answered, filled, cancelled, expired and unknown tokens.
- [ ] Parser passes all 8 cases and never throws.
- [ ] Rotation planner produces a fair calendar and flags at-risk slots.
- [ ] Guided tour completes on desktop and mobile.
- [ ] `npm run verify` is green; Playwright smoke test passes or is reported as not run with the reason.
- [ ] No console errors, no `any`, no TODOs, no lorem ipsum.
- [ ] All docs in section 13 exist.

## 17. Final report (print when finished)

What was built per module, how to run it in 3 commands, the exact result of each check in section 12 (pass, fail, not run and why), the deployed or repo URL, and a list of known limitations.

---

# PART B: PRESENTER WALKTHROUGH (hackathon, 3 minutes)

Use this as the demo script. Before going on stage: open the site, go to Settings, click **Reset demo data**, then **Run the 2-minute demo** once as a rehearsal, then Reset again. Set the browser zoom so the Simulator phones and the request detail fit on one screen. Open the Simulator in a second tab.

**0:00 to 0:20 - The problem (Home page)**
Say: "Peshawar has many thalassemia patients who need blood every 2 to 4 weeks. Today families chase donors through WhatsApp groups all night. Khoon Connect replaces that with an AI agent." Point at the banner: "Everything here uses fictional data, no real donors are contacted."

**0:20 to 0:50 - Register (30 seconds, optional)**
Click Donor profile, show the form quickly: phone validation, eligibility rules. Say: "Donors and patients register once with blood group, area and availability." Skip to the next step if short on time.

**0:50 to 1:20 - One message creates a request (Requests, New)**
Click the sample chip: `B- chahiye, Lady Reading Hospital, kal subah 10 baje, 2 bottles`. Click Parse. Say: "The family writes it like a WhatsApp message, in Roman Urdu. The agent turns it into a structured request, and a human confirms it." Click Create.

**1:20 to 1:50 - The agent picks donors (Request detail)**
Say: "It does not spam everyone. It ranks donors by compatible blood group, distance, reliability and the 90-day donation gap, and contacts the best 8 first." Point at the score and reason column. Switch to the Simulator tab: "These are the donors' phones receiving the message."

**1:50 to 2:20 - The agent escalates by itself (the key moment)**
Say: "Nobody replied." Point at the countdown reaching zero and the feed line "Wave 1 timed out, widening search to 10 km." "The agent decided this on its own and contacted the next group." Switch to the Simulator tab and show new phones lighting up.

**2:20 to 2:45 - Confirmed and closed**
In the Simulator, two donors accept (or auto-reply does it). Say: "Once enough donors accept, the request is confirmed and everyone else gets a thank-you message, so nobody travels for nothing." Show status **Confirmed** and the thank-you messages. Click **Mark donated**: status **Fulfilled**, and open Donors to show that donor's new "eligible again in 90 days".

**2:45 to 3:00 - Thalassemia rotation and close (Patients)**
Open a patient: "For thalassemia patients the agent plans ahead. Each transfusion has a primary donor and two backups, rotated fairly so no one is overused. Three days before, it starts outreach automatically." Click **Trigger next transfusion now** to show it. Finish: "Khoon Connect. Har boond, waqt par."

**If something goes wrong on stage**
- Page looks stale: refresh, the state and clock persist.
- Wrong state or confusing data: Settings, **Reset demo data**, then **Run the 2-minute demo**.
- Too slow or too fast: Settings, change the clock speed, or use **+10 min**.
- Judges ask "is it real?": "The agent logic is real and tested. This demo simulates donor replies in the browser; the Supabase backend with pg_cron, PostGIS and Realtime is the next phase, and the architecture is already built for that swap."

**Likely judge questions and short answers**
- *How do you protect donors?* Eligibility rules, a 90-day gap, a 7-day contact cooldown, quiet hours, and donor phone numbers hidden from families until a donor accepts.
- *What if the AI makes a mistake?* The AI only reads and writes language; compatibility and safety are fixed, tested rules, and a human confirms every parsed request.
- *What if nobody responds?* The agent widens the search up to the whole city, then raises a red alert for a human coordinator.
- *Why Supabase?* Postgres plus PostGIS for distance, pg_cron for the agent heartbeat, Realtime for the live feed, RLS for donor privacy, Auth for roles.