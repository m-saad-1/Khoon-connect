import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Droplets,
  HeartHandshake,
  MapPin,
  Radio,
  Sparkles,
} from "lucide-react";
import { getServerSupabase } from "@/lib/supabase/server";

const steps = [
  {
    number: "01",
    title: "Share the request",
    detail: "Paste a WhatsApp message in English, Urdu, or Roman Urdu.",
    icon: Sparkles,
  },
  {
    number: "02",
    title: "Confirm the details",
    detail: "Review and edit the parsed blood group, hospital, units, and time.",
    icon: CheckCircle2,
  },
  {
    number: "03",
    title: "Agent finds donors",
    detail: "Compatible, eligible donors are ranked and contacted in waves.",
    icon: MapPin,
  },
  {
    number: "04",
    title: "Confirm & coordinate",
    detail: "Escalation continues automatically until enough donors respond.",
    icon: HeartHandshake,
  },
];

export default async function HomePage() {
  const supabase = await getServerSupabase();
  let stats = { donors: 0, fulfilled: 0, avg_minutes_to_confirm: 0 };
  let statsReady = false;
  if (supabase) {
    const result = await supabase.rpc("get_public_stats");
    if (!result.error && result.data?.[0]) {
      stats = result.data[0];
      statsReady = true;
    }
  }

  return (
    <main>
      <section className="relative overflow-hidden">
        <div className="absolute -right-36 -top-32 size-[32rem] rounded-full bg-red-100/70 blur-3xl dark:bg-red-950/30" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 md:grid-cols-[1.1fr_0.9fr] md:px-8 md:py-24">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-red-100 bg-white/80 px-3 py-1.5 text-xs font-semibold text-red-800 dark:border-red-900 dark:bg-stone-900 dark:text-red-200">
              <span className="size-2 animate-pulse rounded-full bg-red-600" />
              Blood donor coordination for Peshawar
            </div>
            <h1 className="max-w-3xl text-5xl font-bold leading-[1.06] tracking-tight sm:text-6xl">
              Every drop,
              <span className="block text-red-700">right on time.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-[var(--muted-foreground)]">
              A calmer, smarter way to connect patients with blood donors. One
              request, compatible donors, and an agent that keeps coordinating.
            </p>
            <p className="mt-3 text-sm font-medium text-stone-700 dark:text-stone-300">
              Har boond, waqt par — every drop, on time.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/login"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-red-700 px-5 text-sm font-semibold text-white shadow-lg shadow-red-900/15 transition hover:bg-red-800"
              >
                Coordinator login <ArrowRight size={17} />
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-12 items-center rounded-xl border border-[var(--border)] bg-[var(--card)] px-5 text-sm font-semibold hover:bg-[var(--muted)]"
              >
                Become a donor
              </Link>
              <Link
                href="/login?demo=1"
                className="inline-flex h-12 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-red-800 hover:bg-red-50 dark:text-red-200 dark:hover:bg-red-950"
              >
                <Droplets size={17} /> Try the demo
              </Link>
            </div>
            <p className="mt-4 text-xs text-[var(--muted-foreground)]">
              Demo login requires the local demo coordinator account to be seeded.
            </p>
          </div>
          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-red-100 to-orange-50 dark:from-red-950/40 dark:to-stone-900" />
            <div className="relative rounded-[2rem] border border-white/70 bg-white p-6 shadow-2xl shadow-red-950/10 dark:border-stone-700 dark:bg-stone-900">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Urgent request</p>
                  <h2 className="mt-1 text-xl font-bold">B− blood needed</h2>
                </div>
                <span className="grid size-12 place-items-center rounded-2xl bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-200">
                  <Droplets size={24} />
                </span>
              </div>
              <div className="mt-5 space-y-3 rounded-2xl bg-[var(--muted)] p-4 text-sm">
                <p className="flex items-center gap-2"><MapPin size={16} className="text-red-700" /> Lady Reading Hospital</p>
                <p className="flex items-center gap-2"><Clock3 size={16} className="text-red-700" /> Needed tomorrow by 10:00 am</p>
              </div>
              <div className="mt-5 flex items-center justify-between">
                <div>
                  <p className="text-2xl font-bold">2 / 3</p>
                  <p className="text-xs text-[var(--muted-foreground)]">units confirmed</p>
                </div>
                <div className="flex -space-x-2">
                  {["A", "S", "M"].map((initial, index) => (
                    <span key={initial} className={`grid size-9 place-items-center rounded-full border-2 border-white text-xs font-bold text-white dark:border-stone-900 ${index === 0 ? "bg-rose-700" : index === 1 ? "bg-orange-600" : "bg-teal-700"}`}>{initial}</span>
                  ))}
                </div>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                <div className="h-full w-2/3 rounded-full bg-red-600" />
              </div>
              <div className="mt-4 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                <Radio size={14} /> Agent is coordinating the next donor
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-[var(--border)] bg-[var(--card)]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-[var(--border)] px-5 py-3 sm:grid-cols-3 sm:divide-x sm:divide-y-0 md:px-8">
          {[
            { label: "Registered donors", value: statsReady ? stats.donors.toLocaleString() : "—" },
            { label: "Requests fulfilled", value: statsReady ? stats.fulfilled.toLocaleString() : "—" },
            { label: "Average time to confirm", value: statsReady && stats.avg_minutes_to_confirm > 0 ? `${Math.round(stats.avg_minutes_to_confirm)} min` : "—" },
          ].map((stat) => (
            <div key={stat.label} className="px-6 py-5 text-center first:pl-0 last:pr-0">
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">{stat.label}{!statsReady ? " · live data unavailable" : ""}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-700">From message to match</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Coordination that keeps moving</h2>
          <p className="mt-3 text-[var(--muted-foreground)]">No more chasing replies across group chats. The agent handles the follow-up while coordinators stay in control.</p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ number, title, detail, icon: Icon }) => (
            <div key={number} className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-widest text-red-700">{number}</span>
                <Icon className="text-red-700" size={20} />
              </div>
              <h3 className="mt-5 font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">{detail}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-center text-sm font-semibold text-stone-700 dark:text-stone-200">
          LLM for language, deterministic rules for medical safety.
        </p>
      </section>

      <footer className="border-t border-[var(--border)] bg-[var(--card)] px-5 py-6 text-center text-xs text-[var(--muted-foreground)]">
        Khoon Connect · Peshawar, Pakistan · Built for timely, respectful donor coordination.
      </footer>
    </main>
  );
}
