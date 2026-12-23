# Modules

| Module | Route | What the user sees and does | How it works | Edge cases |
|---|---|---|---|---|
| M1 Home | `/` | Pitch, counters, role cards, tour and scripted demo | Zustand derives counts from the saved state; the demo action reseeds and starts a critical request | Fresh seed has useful history |
| M2 Donor registration | `/register/donor` | Details, consent and a draggable map pin | React Hook Form and Zod validate; coordinates use an area centroid unless moved | Duplicate phone, underage, low weight, offline tiles |
| M3 Patient registration | `/register/patient` | Patient and guardian details with “Plan donor rotation now” | Zod validates the schedule; `planRotation` builds 120 days of slots | Missing details, past date, at-risk plan |
| M4 Overview | `/overview` | Stats, open requests, map and live feed | Store selectors read the virtual clock; map draws hospital, donor and radius layers | Human-help alert, no requests, unavailable tiles |
| M5 New request | `/requests/new` | Message box, examples and editable confirmation | `parseIntake` suggests fields; `createRequest` runs only after the person confirms them | Missing sign or hospital, guessed or past time |
| M6 Requests | `/requests`, `/requests/:id` | Filters, wave table, full ranking, countdown, timeline and outcomes | Engine transitions and store actions create waves, cancel pending offers and record donation | Terminal actions, no-show, exhaustion, overdue confirmation |
| M7 Donors | `/donors` | Search, filters, history drawer and edit controls | Donor changes update the shared state used by `eligibility` | Empty filters and removal confirmation |
| M8 Patients | `/patients`, `/patients/:id` | Rotation health, month grid, list, replan, swap and trigger | `planRotation` reserves primary and backup donors; engine opens due requests | At-risk slots and no backups |
| M9 Simulator | `/simulator` | Fictional phone conversations and manual replies | Buttons call the same `respondToOutreach` action as public links | No messages and previously answered offers |
| M10 Public reply | `/r/:token` | Bilingual accept or decline card | Token resolves a local outreach record; response is idempotent | Unknown, answered, filled, cancelled or expired link |
| M11 Donor portal | `/donor` | Identity picker, eligibility countdown, offers and impact | Virtual time and donor history drive status; response uses shared action | No incoming messages |
| M12 Family portal | `/family` | Upcoming slots, live tracker and accepted donor contacts | Requests are linked by patient ID; phone details are shown only for accepted donors | No request yet and privacy before acceptance |
| M13 Settings | `/settings` | Time controls, scenarios, safety values, import/export, reset and health | Settings change deterministic engine inputs; import validates with Zod before replacement | Invalid import and storage fallback |
| M14 Tour and fallback | All routes | Spotlight tour, 404 and error recovery | Route-aware overlay remembers completion; boundary can reseed | Keyboard and mobile navigation, unknown route |

All data, donor replies and message delivery are simulated locally. The store uses `DataStore` for persistence so a backend can replace it later.
