# Implementation decisions and assumptions

The supplied specification was treated as the source of truth. This document records choices where it leaves implementation details open and any execution limitations.

## Product and data

- **Peshawar whole-city radius:** the final “whole city” tier is represented by 100 km. It is intentionally wide enough to include the Peshawar donor network and remains the last tier after 5, 10, 20, and 40 km.
- **Geographic data:** hospital and donor coordinates in the demo seed are approximate city/area points, not operational addresses. Donor map output exposes only a first name, blood group, and area; precise donor coordinates and phone numbers remain coordinator-only.
- **Demo numbers:** seeded phone numbers use the reserved-looking `+92300000xxxx` pattern and are synthetic, never contactable.
- **Patient names on parsed requests:** `blood_requests` has no patient-name column in the requested schema. A confirmed patient name is associated with an existing patient record when an exact name match exists; otherwise the original message remains in `raw_text` and the optional name is not used to create or alter a patient record.
- **Coordinator signup:** coordinator accounts are created only after the invite code is checked on the server. Admin API signup confirms email to keep local demos usable without configuring an email provider.
- **Trusted roles:** coordinator/donor roles are stored in Supabase `app_metadata` (admin-controlled), never trusted from user-editable metadata. Donors may change availability on their own row; a database trigger blocks self-edits to blood group, age, weight, donation history, and reliability.
- **No-show recovery:** a confirmed request with a no-show returns to outreach when units remain. This is an explicit recovery transition so one no-show does not strand a patient request.
- **Rotation selection:** one primary and up to two distinct backups are assigned per unit; fewer than three eligible donors are allowed and represented honestly instead of filling the slot with ineligible donors.
- **Time handling:** stored timestamps are UTC. UI labels and date parsing use `Asia/Karachi` (UTC+05:00); coordinator-entered local date/time values are converted explicitly to that zone.
- **Requests and messages:** simulator delivery is the default source of truth. Twilio is optional and isolated; outbound WhatsApp should only be enabled after consent and provider/template setup.
- **Demo reset:** the coordinator reset clears transactional requests, outreach, messages, agent history, and rotation slots, then restores two illustrative requests while preserving donor/patient seed profiles and the demo coordinator.

## Technical

- **Versions:** initialized against the then-current registry releases found during setup: Node 24.20.0, npm 11.19.0, Next.js 16.5.1, Tailwind CSS 4.3.5, and Supabase CLI 3.5.0. The official Next.js App Router, Tailwind v4, and Supabase CLI v3 documentation were checked before scaffolding.
- **Type generation:** `lib/database.types.ts` is kept strongly typed for application implementation. `npm run db:types` regenerates it from a running local Supabase database; generation cannot occur until local services are available.
- **LLM:** only intake text parsing is sent to a configured OpenAI-compatible endpoint. No LLM key or network request is needed for deterministic parsing or database matching.
- **Authentication key migration:** browser code accepts the publishable key or legacy anon key; server-only code accepts the secret key or legacy service-role key. Secret/service-role credentials never enter client components.
- **Map:** OSM tiles and area-level donor points are used without an API key. The map is client-loaded with `next/dynamic` to avoid SSR access to `window`.
- **Response expiry:** donor tokens expire 24 hours after the later of the wave deadline or request's `needed_by` time, allowing scheduled requests to remain answerable while keeping replies bounded.
- **Quiet hours:** 22:00–08:00 is interpreted in Asia/Karachi; critical requests bypass the delay, other requests resume at the next 08:00 local time.
- **RLS and service functions:** anonymous clients receive no table privileges; only the token-response functions and aggregate public statistics are callable anonymously. Security-definer coordinator functions validate the caller or trusted database/service role.

## Environment limitations at implementation time

- The workspace began with only `prompt.md`, no existing application or configured Git remote.
- Docker was unavailable, and no Supabase project credentials were present. Local migrations, pgTAP, seed-user creation, and the Edge Function runtime therefore require a later run in a Docker-enabled environment with Supabase keys.
- GitHub CLI was installed but its stored authentication token was invalid. A GitHub push cannot be made until `gh auth refresh` succeeds or a remote is configured.
- The project is committed locally in logical steps; no external project data or credentials were created or pushed.
