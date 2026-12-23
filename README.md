# Khoon Connect

**Har boond, waqt par.** A browser-only demo for coordinating fictional blood donors in Peshawar. The simulated agent parses a family's message, checks fixed medical safety rules, ranks nearby donors, sends simulated outreach, and widens the search when nobody responds. **AI for language, fixed rules for medical safety.** No real donor is contacted.

## Screenshots

Add screenshots of Home, the request detail during wave two, the phone simulator, and the rotation calendar after staging review.

## Run

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Use **Run the 2-minute demo** on Home, or follow [the presenter walkthrough](docs/WALKTHROUGH.md). Run `npm run verify` for lint, types, unit tests, and production build. Run `npm run test:e2e` for the browser smoke test after installing Chromium with `npx playwright install chromium`.

## Deploy to Vercel

The repository includes a Vercel configuration for this Vite app: install with `npm ci`, build with `npm run build`, publish `dist`, and rewrite app routes to `index.html`. To deploy from your computer, install Node.js 20.19 or newer, then run:

```sh
npm ci
npx vercel login
npx vercel --prod
```

The first deployment asks to link this folder to a Vercel project. Choose the existing Khoon Connect project if prompted. Vercel uses the committed configuration; do not set a Next.js framework preset or add environment variables. Git pushes deploy automatically only after this GitHub repository is connected to that Vercel project and its Production Branch is set to `main`.

## Features

Donor and patient registration, message parsing with human confirmation, deterministic eligibility and ranking, timed outreach waves, simulated phone replies, public response links, donation outcomes, a 120-day thalassemia rotation, family privacy, a virtual clock, multi-tab sync, import/export, reset, and a guided tour. Navigation has Coordinator, Donor, and Family views.

## Technology

Vite, React 18, strict TypeScript, Tailwind CSS, React Router, Zustand, React Hook Form, Zod, Leaflet, date-fns, Vitest, React Testing Library, and Playwright. Fonts and UI assets are bundled locally. A service worker keeps the opened demo available offline; map tiles are the sole optional network dependency.

## Limits and backend roadmap

This is a demo. Data lives in this browser's local storage; links work only in the same browser profile. Messages and replies are simulated. Hospital and area coordinates are approximate. A production deployment would need identity, consent, clinical review, audited messaging, and a real data store. The [architecture guide](docs/ARCHITECTURE.md) maps the local store to Supabase without changing the UI rules.
