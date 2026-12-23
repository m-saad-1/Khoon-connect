# Decisions and assumptions

- Replaced the original Next.js/Supabase runtime with Vite because Prompt2 explicitly requires no backend and a Vite SPA. Kept the Khoon Connect identity, red palette, tagline, and Peshawar focus.
- Local dates are displayed in Asia/Karachi. The reset clock uses the current Pakistan calendar date at 10:30 AM; the engine takes explicit virtual timestamps.
- The domain engine uses seeded tokens so pure tests are reproducible. At the browser store boundary, new outreach tokens are replaced with 24 hex characters from `crypto.getRandomValues`; the seeded token remains the fallback. Tokens are for demo links only.
- The scripted B- request uses the wave-size rule `min(units × 3, 8)`, so two units send six offers in wave one. The walkthrough's phrase “best eight” is an upper cap, not the two-unit wave count.
- A rotation slot represents one unit. Primary and two backups are reserved for that slot, which can make future slots at risk with only 60 donors.
- The seed starts the first transfusion four days out so the scripted demo does not automatically launch an unrelated rotation request on its first tick.
- “Whole city” uses a serializable 9,999 km tier, effectively unbounded for Peshawar, and a 60 km reference radius for ranking. Infinity cannot survive JSON storage.
- Read-only exploration works with fictional roles and no authentication. A real deployment would require verified identities and access controls.
- Browser local storage is the single source of truth; a BroadcastChannel and storage event inform other tabs. A simple heartbeat selects one engine tab.
- Map tiles may fail offline, but markers are still rendered against the map's neutral background.
- The production service worker caches same-origin assets after the first online load. The demo can then continue through an offline refresh; map tiles are still optional.
- Import validates state before replacement. No import side effects occur on invalid JSON.
