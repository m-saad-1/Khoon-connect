"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Activity, CalendarDays, Check, ChevronRight, Droplets, Heart, HeartPulse, LayoutDashboard, MessageSquare, Plus, RotateCcw, Settings, Trash2, Users, X } from "lucide-react";
import type { BloodGroup } from "@/lib/domain";

const KEY = "khoon-connect-demo-v3";
const GROUPS: BloodGroup[] = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];
const COMPAT: Record<BloodGroup, BloodGroup[]> = {
  "O-": ["O-"], "O+": ["O-", "O+"], "A-": ["O-", "A-"], "A+": ["O-", "O+", "A-", "A+"],
  "B-": ["O-", "B-"], "B+": ["O-", "O+", "B-", "B+"], "AB-": ["O-", "A-", "B-", "AB-"], "AB+": GROUPS,
};
type Donor = { id: string; name: string; group: BloodGroup; area: string; phone: string; available: boolean };
type Reply = { donorId: string; status: "Pending" | "Accepted" | "Declined" | "Donated"; wave: number };
type RequestItem = { id: string; patient: string; group: BloodGroup; units: number; hospital: string; phone: string; urgency: string; date: string; status: string; replies: Reply[] };
type Patient = { id: string; name: string; group: BloodGroup; condition: string; hospital: string; interval: number; units: number; date: string };
type State = { donors: Donor[]; requests: RequestItem[]; patients: Patient[]; auto: boolean };
type Page = "Home" | "Overview" | "Requests" | "Donors" | "Patients" | "Simulator" | "Settings";
const uid = () => crypto.randomUUID();
const dateIn = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const showDate = (v: string) => new Date(v + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
const input = "mt-1 h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm";
const primary = "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800";
const secondary = "inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-3 text-sm hover:bg-[var(--muted)]";
const card = "rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm";

function seed(): State {
  return {
    donors: [
      { id: "d1", name: "Amina Khan", group: "B-", area: "University Town", phone: "+92 300 555 0101", available: true },
      { id: "d2", name: "Saad Ali", group: "O-", area: "Hayatabad", phone: "+92 300 555 0102", available: true },
      { id: "d3", name: "Mariam Shah", group: "B-", area: "Saddar", phone: "+92 300 555 0103", available: true },
      { id: "d4", name: "Hamza Noor", group: "A+", area: "Dabgari", phone: "+92 300 555 0104", available: true },
    ],
    requests: [{ id: "r1", patient: "Demo patient", group: "B-", units: 2, hospital: "Lady Reading Hospital", phone: "+92 300 555 0199", urgency: "Urgent", date: dateIn(1), status: "Outreach", replies: [{ donorId: "d1", status: "Pending", wave: 1 }, { donorId: "d2", status: "Accepted", wave: 1 }] }],
    patients: [{ id: "p1", name: "Demo patient", group: "B-", condition: "Thalassemia", hospital: "Lady Reading Hospital", interval: 21, units: 2, date: dateIn(7) }],
    auto: false,
  };
}
function read(): State {
  try {
    const saved = localStorage.getItem(KEY);
    if (!saved) return seed();
    const value = JSON.parse(saved) as Partial<State>;
    const defaults = seed();
    return { donors: Array.isArray(value.donors) ? value.donors : defaults.donors, requests: Array.isArray(value.requests) ? value.requests : defaults.requests, patients: Array.isArray(value.patients) ? value.patients : defaults.patients, auto: value.auto === true };
  } catch { return seed(); }
}
const SERVER_SEED = seed();
let cachedRaw: string | null | undefined;
let cachedState: State = SERVER_SEED;
const listeners = new Set<() => void>();
function getSnapshot(): State {
  const raw = localStorage.getItem(KEY);
  if (raw === cachedRaw) return cachedState;
  cachedRaw = raw;
  cachedState = raw ? read() : SERVER_SEED;
  return cachedState;
}
function getServerSnapshot(): State { return SERVER_SEED; }
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
}
function updateData(update: State | ((current: State) => State)) {
  const next = typeof update === "function" ? update(getSnapshot()) : update;
  const raw = JSON.stringify(next);
  localStorage.setItem(KEY, raw);
  cachedRaw = raw;
  cachedState = next;
  listeners.forEach((listener) => listener());
}
function Field({ name, label, children }: { name?: string; label: string; children: React.ReactNode }) { return <label className="block text-xs font-medium" htmlFor={name}>{label}{children}</label>; }
function BloodSelect(props: { name: string }) { return <select name={props.name} className={input}>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select>; }

export function LocalDemo() {
  const data = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [page, setPage] = useState<Page>("Home");
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const log = (msg: string) => { setNotice(msg); window.setTimeout(() => setNotice(""), 3000); };
  const open = data.requests.filter((r) => !["Fulfilled", "Cancelled"].includes(r.status));
  const pending = data.requests.reduce((sum, r) => sum + r.replies.filter((x) => x.status === "Pending").length, 0);
  const current = data.requests.find((r) => r.id === selected);
  const matched = (group: BloodGroup, prior: Reply[] = [], limit = 3) => {
    const used = new Set(prior.map((x) => x.donorId));
    return data.donors.filter((d) => d.available && COMPAT[group].includes(d.group) && !used.has(d.id)).slice(0, limit);
  };
  function saveRequest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    const r: RequestItem = { id: uid(), patient: String(f.get("patient")).trim(), group: f.get("group") as BloodGroup, units: Number(f.get("units")), hospital: String(f.get("hospital")).trim(), phone: String(f.get("phone")).trim(), urgency: String(f.get("urgency")), date: String(f.get("date")), status: "Outreach", replies: [] };
    r.replies = matched(r.group).map((d) => ({ donorId: d.id, status: "Pending", wave: 1 }));
    updateData((s) => ({ ...s, requests: [r, ...s.requests] }));
    setSelected(r.id); e.currentTarget.reset(); log(r.replies.length ? "Request saved; compatible donors were matched." : "Request saved. No available compatible donors found.");
    if (data.auto && r.replies[0]) window.setTimeout(() => answer(r.id, r.replies[0].donorId, "Accepted"), 300);
  }
  function answer(rid: string, did: string, status: "Accepted" | "Declined") {
    updateData((s) => ({ ...s, requests: s.requests.map((r) => {
      if (r.id !== rid) return r;
      const replies = r.replies.map((x) => x.donorId === did ? { ...x, status } : x);
      const count = replies.filter((x) => ["Accepted", "Donated"].includes(x.status)).length;
      return { ...r, replies, status: count >= r.units ? "Confirmed" : "Outreach" };
    }) }));
    const donor = data.donors.find((d) => d.id === did); log((donor?.name || "Donor") + " " + status.toLowerCase() + " the request.");
  }
  function donate(rid: string, did: string) {
    updateData((s) => ({ ...s, donors: s.donors.map((d) => d.id === did ? { ...d, available: false } : d), requests: s.requests.map((r) => {
      if (r.id !== rid) return r;
      const replies = r.replies.map((x) => x.donorId === did ? { ...x, status: "Donated" as const } : x);
      return { ...r, replies, status: replies.filter((x) => x.status === "Donated").length >= r.units ? "Fulfilled" : r.status };
    }) }));
    log("Donation recorded. Donor marked unavailable.");
  }
  function addDonor(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    const d = { id: uid(), name: String(f.get("name")).trim(), group: f.get("group") as BloodGroup, area: String(f.get("area")).trim(), phone: String(f.get("phone")).trim(), available: true };
    updateData((s) => ({ ...s, donors: [d, ...s.donors] })); e.currentTarget.reset(); log("Donor added to local directory.");
  }
  function addPatient(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    const p = { id: uid(), name: String(f.get("name")).trim(), group: f.get("group") as BloodGroup, condition: String(f.get("condition")).trim(), hospital: String(f.get("hospital")).trim(), interval: Number(f.get("interval")), units: Number(f.get("units")), date: String(f.get("date")) };
    updateData((s) => ({ ...s, patients: [p, ...s.patients] })); e.currentTarget.reset(); log("Recurring patient schedule saved.");
  }
  function patientRequest(p: Patient) {
    const r: RequestItem = { id: uid(), patient: p.name, group: p.group, units: p.units, hospital: p.hospital, phone: "", urgency: "Scheduled", date: p.date, status: "Outreach", replies: [] };
    r.replies = matched(r.group).map((d) => ({ donorId: d.id, status: "Pending", wave: 1 }));
    updateData((s) => ({ ...s, requests: [r, ...s.requests] })); setPage("Requests"); setSelected(r.id); log("Scheduled request opened and matched.");
  }
  function wave(r: RequestItem) {
    const count = Math.max(0, ...r.replies.map((x) => x.wave)) + 1;
    const next = matched(r.group, r.replies, 5).map((d) => ({ donorId: d.id, status: "Pending" as const, wave: count }));
    if (!next.length) { log("No more compatible available donors. Follow up manually."); return; }
    updateData((s) => ({ ...s, requests: s.requests.map((x) => x.id === r.id ? { ...x, status: "Outreach", replies: [...x.replies, ...next] } : x) }));
    log("Wave " + count + " started with " + next.length + " donor(s).");
  }
  const nav: { name: Page; icon: typeof Activity }[] = [{ name: "Home", icon: Heart }, { name: "Overview", icon: LayoutDashboard }, { name: "Requests", icon: Droplets }, { name: "Donors", icon: Users }, { name: "Patients", icon: HeartPulse }, { name: "Simulator", icon: MessageSquare }, { name: "Settings", icon: Settings }];
  const go = (p: Page) => { setPage(p); setSelected(null); };
  const statusStyle = (status: string) => status === "Fulfilled" || status === "Accepted" || status === "Donated" ? "bg-emerald-100 text-emerald-800" : status === "Declined" || status === "Cancelled" ? "bg-stone-100 text-stone-600" : "bg-amber-100 text-amber-800";

  return <div className="min-h-screen bg-[var(--background)]">
    <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--card)]/95 backdrop-blur"><div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-4 sm:px-6"><button onClick={() => go("Home")} className="flex items-center gap-3 text-left"><span className="grid size-10 place-items-center rounded-xl bg-red-700 text-white"><Droplets size={22}/></span><span><strong className="block text-sm">Khoon Connect</strong><span className="text-xs text-[var(--muted-foreground)]">Local demo workspace</span></span></button><span className="hidden rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 sm:inline">Saved in this browser</span><button title="Reset demo" className="grid size-9 place-items-center rounded-xl border border-[var(--border)] hover:bg-[var(--muted)]" onClick={() => { if (confirm("Restore starter demo data?")) { updateData(seed()); setSelected(null); log("Starter demo data restored."); } }}><RotateCcw size={16}/></button></div></header>
    <div className="mx-auto grid max-w-[1400px] md:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="hidden border-r border-[var(--border)] px-3 py-6 md:block"><nav className="space-y-1">{nav.map(({ name, icon: Icon }) => <button key={name} onClick={() => go(name)} className={"flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium " + (page === name ? "bg-red-50 text-red-800" : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]")}><Icon size={17}/>{name}{name === "Simulator" && pending > 0 && <span className="ml-auto rounded-full bg-red-700 px-2 py-0.5 text-[10px] text-white">{pending}</span>}</button>)}</nav><p className="mt-8 rounded-xl bg-red-50 p-3 text-xs leading-5 text-red-900">Fictional sample data. This demo never contacts real donors.</p></aside>
      <main className="min-w-0 px-4 py-6 pb-24 sm:px-6 md:px-8 md:py-8">
        {page !== "Home" && <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-red-700">Peshawar · Browser-only</p><h1 className="mt-1 text-2xl font-bold sm:text-3xl">{selected && page === "Requests" ? "Request details" : page === "Overview" ? "Coordinator dashboard" : page}</h1><p className="mt-1 text-sm text-[var(--muted-foreground)]">{page === "Overview" ? "Coordinate requests, donors, and recurring care." : page === "Simulator" ? "Test replies without sending messages." : page === "Patients" ? "Manage transfusion schedules and open requests." : page === "Requests" ? "Create requests, match donors, and record outcomes." : page === "Settings" ? "Control and reset your local demo." : "Manage your local donor directory."}</p></div>{page === "Requests" && !selected && <button className={primary} onClick={() => setSelected("new")}><Plus size={16}/> New request</button>}</div>}
        {notice && <div role="status" className="mb-5 flex justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}<button onClick={() => setNotice("")}><X size={16}/></button></div>}
        {page === "Home" && <><section className="overflow-hidden rounded-3xl bg-gradient-to-br from-red-800 via-red-700 to-rose-600 px-6 py-9 text-white shadow-lg sm:px-10 sm:py-12"><p className="text-sm font-semibold text-red-100">Peshawar · Har boond, waqt par</p><h1 className="mt-3 max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">A blood donor is closer than you think.</h1><p className="mt-4 max-w-xl text-sm leading-6 text-red-50 sm:text-base">Find your place in a caring local community. Create a donor profile, manage patient care, or explore the coordination demo.</p><div className="mt-7 flex flex-wrap gap-3"><button className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-red-800 hover:bg-red-50" onClick={() => go("Donors")}><Users size={17}/> Donor profile</button><button className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/50 px-5 text-sm font-bold text-white hover:bg-white/10" onClick={() => go("Patients")}><HeartPulse size={17}/> Patient profile</button></div></section><div className="mt-6 grid gap-4 lg:grid-cols-3"><button onClick={() => go("Donors")} className={card + " text-left transition hover:-translate-y-0.5 hover:border-red-200 hover:shadow-md"}><span className="grid size-11 place-items-center rounded-xl bg-red-50 text-red-700"><Users size={21}/></span><h2 className="mt-4 font-semibold">I want to donate</h2><p className="mt-1 text-sm leading-5 text-[var(--muted-foreground)]">Create your donor profile, choose your blood group, and set your availability.</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-red-700">Open donor profile <ChevronRight size={15}/></span></button><button onClick={() => go("Patients")} className={card + " text-left transition hover:-translate-y-0.5 hover:border-red-200 hover:shadow-md"}><span className="grid size-11 place-items-center rounded-xl bg-rose-50 text-rose-700"><HeartPulse size={21}/></span><h2 className="mt-4 font-semibold">I need ongoing care</h2><p className="mt-1 text-sm leading-5 text-[var(--muted-foreground)]">Add a patient profile and keep recurring transfusion dates in one place.</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-red-700">Open patient profile <ChevronRight size={15}/></span></button><button onClick={() => go("Overview")} className={card + " text-left transition hover:-translate-y-0.5 hover:border-red-200 hover:shadow-md"}><span className="grid size-11 place-items-center rounded-xl bg-amber-50 text-amber-700"><LayoutDashboard size={21}/></span><h2 className="mt-4 font-semibold">Coordinator workspace</h2><p className="mt-1 text-sm leading-5 text-[var(--muted-foreground)]">See requests, simulate donor replies, and record donation outcomes.</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-red-700">Explore the demo <ChevronRight size={15}/></span></button></div><div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"><span className="text-sm text-[var(--muted-foreground)]">This demo saves profiles only in this browser. It does not contact real donors.</span><span className="text-xs font-medium text-emerald-800">{data.donors.length} donors · {data.patients.length} patient profiles</span></div></>}
        {page === "Overview" && <><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[[Droplets, "Open requests", open.length], [Users, "Registered donors", data.donors.length], [HeartPulse, "Available donors", data.donors.filter((d) => d.available).length], [MessageSquare, "Awaiting replies", pending]].map(([Icon, label, value]) => { const I = Icon as typeof Activity; return <div key={label as string} className={card}><div className="flex items-center justify-between text-sm text-[var(--muted-foreground)]">{label as string}<I size={17} className="text-red-700"/></div><p className="mt-3 text-3xl font-bold">{value as number}</p></div>; })}</div><div className="mt-5 grid gap-5 xl:grid-cols-[1.3fr_0.7fr]"><section className={card}><div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold">Active requests</h2><p className="mt-1 text-xs text-[var(--muted-foreground)]">Current donor coordination</p></div><button className={secondary} onClick={() => go("Requests")}>All requests <ChevronRight size={14}/></button></div>{open.length ? open.map((r) => <button key={r.id} onClick={() => { setPage("Requests"); setSelected(r.id); }} className="mb-2 flex w-full items-center justify-between rounded-xl border border-[var(--border)] p-4 text-left hover:bg-red-50/40"><span><strong>{r.group} · {r.units} unit(s)</strong><span className={"ml-2 rounded-full px-2 py-0.5 text-[10px] " + statusStyle(r.status)}>{r.status}</span><span className="block mt-1 text-sm">{r.patient} · {r.hospital}</span><span className="mt-1 block text-xs text-[var(--muted-foreground)]">{r.replies.filter((x) => x.status === "Accepted" || x.status === "Donated").length}/{r.units} accepted · needed {showDate(r.date)}</span></span><ChevronRight size={17}/></button>) : <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">No active requests.</p>}</section><section className={card}><h2 className="font-semibold">Demo walkthrough</h2><ol className="mt-4 space-y-3 text-sm"><li>1. Create a request or open the sample request.</li><li>2. Review compatible donors in the request details.</li><li>3. Use the simulator to accept or decline.</li><li>4. Record donation and see the request fulfilled.</li><li>5. Add patients and open scheduled requests.</li></ol></section></div><p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-950">Training demo only. Sample people and phone numbers are fictional. No messages are sent; this does not verify donor eligibility or replace clinical advice.</p></>}
        {page === "Requests" && selected === "new" && <section className={card + " max-w-3xl"}><div className="mb-4 flex justify-between"><h2 className="font-semibold">New blood request</h2><button className={secondary} onClick={() => setSelected(null)}>Cancel</button></div><form onSubmit={saveRequest} className="grid gap-4 sm:grid-cols-2"><Field label="Patient name"><input name="patient" required className={input}/></Field><Field label="Blood group"><BloodSelect name="group"/></Field><Field label="Units"><input name="units" type="number" min="1" max="10" defaultValue="1" className={input}/></Field><Field label="Urgency"><select name="urgency" className={input}><option>Urgent</option><option>Critical</option><option>Scheduled</option></select></Field><Field label="Hospital"><input name="hospital" required className={input}/></Field><Field label="Contact phone"><input name="phone" className={input}/></Field><Field label="Needed by"><input name="date" type="date" min={dateIn(0)} defaultValue={dateIn(1)} className={input}/></Field><button className={primary + " self-end"}><Activity size={15}/> Create and match</button></form></section>}
        {page === "Requests" && !selected && <div className="space-y-3">{data.requests.map((r) => <button key={r.id} onClick={() => setSelected(r.id)} className={card + " flex w-full items-center justify-between text-left"}><span><strong>{r.group} · {r.units} unit(s)</strong><span className={"ml-2 rounded-full px-2 py-1 text-xs " + statusStyle(r.status)}>{r.status}</span><span className="mt-1 block text-sm">{r.patient} · {r.hospital}</span><span className="mt-1 block text-xs text-[var(--muted-foreground)]">{r.replies.length} contacted · needed {showDate(r.date)}</span></span><ChevronRight size={18}/></button>)}{!data.requests.length && <p className={card}>No requests. Create one to start matching.</p>}</div>}
        {page === "Requests" && selected && selected !== "new" && current && <div className="space-y-4"><button onClick={() => setSelected(null)} className={secondary}>← All requests</button><section className={card}><div className="flex flex-wrap justify-between"><div><span className="rounded-lg bg-red-50 px-3 py-1 font-bold text-red-800">{current.group}</span><span className={"ml-2 rounded-full px-2 py-1 text-xs " + statusStyle(current.status)}>{current.status}</span><h2 className="mt-3 text-xl font-bold">{current.patient}</h2><p className="mt-1 text-sm text-[var(--muted-foreground)]">{current.hospital} · {current.phone || "No phone"}</p></div><p className="text-right text-sm">{current.replies.filter((x) => x.status === "Accepted" || x.status === "Donated").length}/{current.units}<span className="block text-xs text-[var(--muted-foreground)]">confirmed</span></p></div><div className="mt-4 flex flex-wrap gap-2"><button className={primary} onClick={() => wave(current)}><Activity size={15}/> Run next donor wave</button>{!["Fulfilled", "Cancelled"].includes(current.status) && <button className={secondary} onClick={() => { updateData((s) => ({ ...s, requests: s.requests.map((r) => r.id === current.id ? { ...r, status: "Cancelled" } : r) })); log("Request cancelled."); }}>Cancel request</button>}</div></section><section className={card}><h2 className="font-semibold">Donor outreach ({current.replies.length})</h2><div className="mt-3 space-y-2">{current.replies.map((reply) => { const d = data.donors.find((x) => x.id === reply.donorId); if (!d) return null; return <div key={reply.donorId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3"><span><strong className="text-sm">{d.name}</strong><span className="ml-2 text-xs text-[var(--muted-foreground)]">{d.group} · {d.area} · Wave {reply.wave}</span><span className="mt-1 block text-xs text-[var(--muted-foreground)]">{d.phone}</span></span><span className="flex items-center gap-2"><span className={"rounded-full px-2 py-1 text-xs " + statusStyle(reply.status)}>{reply.status}</span>{reply.status === "Pending" && <><button aria-label="Accept" onClick={() => answer(current.id, d.id, "Accepted")} className="grid size-8 place-items-center rounded-lg bg-emerald-50 text-emerald-800"><Check size={15}/></button><button aria-label="Decline" onClick={() => answer(current.id, d.id, "Declined")} className="grid size-8 place-items-center rounded-lg bg-stone-100"><X size={15}/></button></>}{reply.status === "Accepted" && <button className={primary} onClick={() => donate(current.id, d.id)}>Record donation</button>}</span></div>; })}{!current.replies.length && <p className="text-sm text-[var(--muted-foreground)]">No compatible donors yet. Add donors, then run a new wave.</p>}</div></section></div>}
        {page === "Donors" && <div className="grid gap-5 xl:grid-cols-[0.7fr_1.3fr]"><section className={card}><h2 className="font-semibold">Add donor</h2><form onSubmit={addDonor} className="mt-4 space-y-3"><Field label="Full name"><input name="name" required className={input}/></Field><Field label="Blood group"><BloodSelect name="group"/></Field><Field label="Area"><input name="area" required className={input}/></Field><Field label="Phone"><input name="phone" required className={input}/></Field><button className={primary + " w-full"}><Plus size={15}/> Add donor</button></form></section><section className={card}><h2 className="font-semibold">Donor directory · {data.donors.length}</h2><div className="mt-3 space-y-2">{data.donors.map((d) => <div key={d.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3"><span><strong>{d.name}</strong><span className="ml-2 rounded bg-red-50 px-2 py-1 text-xs font-bold text-red-800">{d.group}</span><span className="mt-1 block text-xs text-[var(--muted-foreground)]">{d.area} · {d.phone}</span></span><span className="flex items-center gap-2"><button onClick={() => updateData((s) => ({ ...s, donors: s.donors.map((x) => x.id === d.id ? { ...x, available: !x.available } : x) }))} className={"rounded-full px-2 py-1 text-xs " + (d.available ? "bg-emerald-100 text-emerald-800" : "bg-stone-100")}>{d.available ? "Available" : "Unavailable"}</button><button aria-label="Delete donor" onClick={() => updateData((s) => ({ ...s, donors: s.donors.filter((x) => x.id !== d.id) }))} className="text-stone-500"><Trash2 size={15}/></button></span></div>)}</div></section></div>}
        {page === "Patients" && <div className="grid gap-5 xl:grid-cols-[0.7fr_1.3fr]"><section className={card}><h2 className="font-semibold">Add recurring patient</h2><form onSubmit={addPatient} className="mt-4 space-y-3"><Field label="Name"><input name="name" required className={input}/></Field><Field label="Blood group"><BloodSelect name="group"/></Field><Field label="Condition"><input name="condition" defaultValue="Thalassemia" required className={input}/></Field><Field label="Hospital"><input name="hospital" required className={input}/></Field><div className="grid grid-cols-2 gap-3"><Field label="Interval (days)"><input name="interval" type="number" min="7" defaultValue="21" className={input}/></Field><Field label="Units"><input name="units" type="number" min="1" defaultValue="2" className={input}/></Field></div><Field label="Next transfusion"><input name="date" type="date" defaultValue={dateIn(7)} className={input}/></Field><button className={primary + " w-full"}><Plus size={15}/> Save schedule</button></form></section><section className={card}><h2 className="font-semibold">Patient rotations</h2><div className="mt-3 space-y-3">{data.patients.map((p) => <article key={p.id} className="rounded-xl border border-[var(--border)] p-4"><div className="flex flex-wrap justify-between gap-3"><span><strong>{p.name}</strong><span className="ml-2 rounded bg-red-50 px-2 py-1 text-xs font-bold text-red-800">{p.group}</span><span className="mt-1 block text-sm text-[var(--muted-foreground)]">{p.condition} · {p.hospital}</span><span className="mt-1 flex items-center gap-1 text-xs text-[var(--muted-foreground)]"><CalendarDays size={13}/> {showDate(p.date)} · every {p.interval} days · {p.units} units</span></span><button className={secondary} onClick={() => patientRequest(p)}><Droplets size={14}/> Open request</button></div><div className="mt-3 grid grid-cols-3 gap-2">{[0, 1, 2].map((n) => <div key={n} className="rounded-lg bg-[var(--muted)] p-2 text-center text-xs">{showDate(new Date(new Date(p.date + "T12:00:00").getTime() + n * p.interval * 86400000).toISOString().slice(0, 10))}</div>)}</div></article>)}</div></section></div>}
        {page === "Simulator" && <><p className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">Replies are simulated locally. No SMS or WhatsApp messages are sent.</p><div className="grid gap-3 lg:grid-cols-2">{data.requests.flatMap((r) => r.replies.map((x) => ({ r, x, d: data.donors.find((d) => d.id === x.donorId) }))).filter((x) => x.d).map(({ r, x, d }) => <section key={r.id + x.donorId} className={card}><div className="flex justify-between"><span><strong>{d!.name}</strong><span className="ml-2 text-xs text-[var(--muted-foreground)]">{d!.area} · Wave {x.wave}</span></span><span className={"rounded-full px-2 py-1 text-xs " + statusStyle(x.status)}>{x.status}</span></div><p className="my-3 rounded-xl bg-[var(--muted)] p-3 text-sm">{r.patient} needs {r.units} unit(s) of {r.group} blood at {r.hospital}. Can you donate?</p>{x.status === "Pending" && <div className="flex gap-2"><button className={primary} onClick={() => answer(r.id, d!.id, "Accepted")}><Check size={14}/> Accept</button><button className={secondary} onClick={() => answer(r.id, d!.id, "Declined")}><X size={14}/> Decline</button></div>}{x.status === "Accepted" && <button className={primary} onClick={() => donate(r.id, d!.id)}>Record donation</button>}</section>)}{!data.requests.some((r) => r.replies.length) && <p className={card}>No simulator messages yet. Create a request to match donors.</p>}</div></>}
        {page === "Settings" && <div className="max-w-2xl space-y-4"><section className={card}><h2 className="font-semibold">Demo settings</h2><label className="mt-4 flex items-center justify-between rounded-xl border border-[var(--border)] p-4"><span><strong className="block text-sm">Auto-accept first match</strong><span className="text-xs text-[var(--muted-foreground)]">Simulates one donor reply after creating a request.</span></span><input type="checkbox" checked={data.auto} onChange={(e) => updateData((s) => ({ ...s, auto: e.target.checked }))} className="size-5 accent-red-700"/></label></section><section className={card}><h2 className="font-semibold">Local data</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">Saved only in this browser. It is not uploaded or shared. Clearing browser storage removes it.</p><p className="mt-2 text-xs">{data.requests.length} requests · {data.donors.length} donors · {data.patients.length} patients</p><button className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-red-200 px-4 text-sm font-semibold text-red-800 hover:bg-red-50" onClick={() => { if (confirm("Restore starter demo data?")) { updateData(seed()); setSelected(null); log("Starter data restored."); } }}><RotateCcw size={15}/> Restore sample demo</button></section><p className="rounded-xl bg-amber-50 p-4 text-xs leading-5 text-amber-950">Training demo only. Fictional sample details. No donor eligibility verification, messages, or medical guidance.</p></div>}
      </main></div>
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-7 border-t border-[var(--border)] bg-[var(--card)] px-1 py-1 md:hidden">{nav.map(({ name, icon: Icon }) => <button key={name} onClick={() => go(name)} className={"flex flex-col items-center gap-1 py-2 text-[9px] " + (page === name ? "text-red-700" : "text-[var(--muted-foreground)]")}><Icon size={17}/>{name}</button>)}</nav>
    <footer className="mx-auto max-w-[1400px] px-4 pb-20 pt-3 text-center text-[10px] text-[var(--muted-foreground)] md:pb-5">Khoon Connect · local-only demo · fictional sample data</footer>
  </div>;
}
