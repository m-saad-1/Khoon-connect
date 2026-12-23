# Architecture

```mermaid
flowchart LR
  UI[React routes and components] --> Store[Zustand store]
  Store --> Repo[DataStore interface]
  Repo --> Local[LocalStore: one JSON blob]
  Store --> Engine[Pure domain engine]
  Engine --> Rules[Eligibility, ranking, compatibility, rotation, parser]
  Runner[Leader-tab virtual clock] --> Store
  Local <--> Tabs[Storage event and BroadcastChannel]
```

`src/domain` contains pure functions. The engine's `step(state, nowISO)` takes an explicit timestamp and returns a new state and events. It expires overdue requests, starts or times out waves, applies planned replies, and opens rotation requests. The runner advances virtual time by the configured seconds each real second. Reset sets the clock to today's 10:30 AM in Pakistan so quiet hours do not interrupt the stage demo.

The store exposes actions to the UI. Its repository implements `DataStore`, keeping browser storage out of components. State is saved under `khoon-connect:v1`, debounced by 300 ms and flushed on unload. Invalid saved JSON restores seed data with a notice. In-memory mode handles storage failure. Tabs sync via storage events and BroadcastChannel. A localStorage heartbeat every two seconds elects a leader; takeover occurs after six seconds.

In production, a small service worker caches the SPA shell and same-origin static assets. Route chunks are prefetched after activation so an already opened demo can continue through route changes and refresh while Wi-Fi is down. External map tiles are optional and are not cached.

## Backend phase 2 mapping

| Demo piece | Later (Supabase) |
|---|---|
| `DataStore` / `LocalStore` | `SupabaseStore` using supabase-js |
| Virtual clock and `engine.step` | `agent_tick()` in Postgres scheduled with `pg_cron` |
| Seeded planned replies | Real donor replies via response page or WhatsApp |
| Rule-based parser | Edge Function with LLM plus rules fallback |
| Cross-tab sync | Realtime `postgres_changes` |
| Role switcher | Supabase Auth and RLS policies |
| Haversine in JS | PostGIS `ST_DWithin` |

The domain tests become corresponding pgTAP cases when rules are ported to SQL. Real donor data, consent, messaging, and clinical governance are outside this frontend demo.
