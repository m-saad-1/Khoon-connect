"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Activity, ArrowDownToLine, Check, Droplets, Heart, MapPin, Plus, Trash2, Users } from "lucide-react";

type BloodGroup = "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-";
type RequestItem = {
  id: string;
  patient: string;
  bloodGroup: BloodGroup;
  units: number;
  hospital: string;
  contact: string;
  createdAt: string;
  fulfilled: boolean;
};
type Donor = { id: string; name: string; bloodGroup: BloodGroup; area: string; contact: string };

const STORAGE_KEY = "khoon-connect-local-v1";
const groups: BloodGroup[] = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const fieldClass = "h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100";

export default function HomePage() {
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [donors, setDonors] = useState<Donor[]>([]);
  const [tab, setTab] = useState<"requests" | "donors">("requests");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const data = JSON.parse(saved) as { requests?: RequestItem[]; donors?: Donor[] };
        setRequests(Array.isArray(data.requests) ? data.requests : []);
        setDonors(Array.isArray(data.donors) ? data.donors : []);
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(STORAGE_KEY, JSON.stringify({ requests, donors }));
  }, [ready, requests, donors]);

  const openCount = useMemo(() => requests.filter((item) => !item.fulfilled).length, [requests]);

  function addRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const request: RequestItem = {
      id: crypto.randomUUID(),
      patient: String(form.get("patient")).trim(),
      bloodGroup: form.get("bloodGroup") as BloodGroup,
      units: Number(form.get("units")),
      hospital: String(form.get("hospital")).trim(),
      contact: String(form.get("contact")).trim(),
      createdAt: new Date().toISOString(),
      fulfilled: false,
    };
    setRequests((items) => [request, ...items]);
    event.currentTarget.reset();
  }

  function addDonor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const donor: Donor = {
      id: crypto.randomUUID(),
      name: String(form.get("name")).trim(),
      bloodGroup: form.get("bloodGroup") as BloodGroup,
      area: String(form.get("area")).trim(),
      contact: String(form.get("contact")).trim(),
    };
    setDonors((items) => [donor, ...items]);
    event.currentTarget.reset();
  }

  return (
    <main className="min-h-screen">
      <header className="border-b border-[var(--border)] bg-[var(--card)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 md:px-8">
          <a href="#top" className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-red-700 text-white"><Droplets size={22} /></span>
            <span><strong className="block text-base">Khoon Connect</strong><span className="text-xs text-[var(--muted-foreground)]">Har boond, waqt par</span></span>
          </a>
          <span className="hidden items-center gap-2 text-sm text-[var(--muted-foreground)] sm:flex"><span className="size-2 rounded-full bg-emerald-500" /> Local mode</span>
        </div>
      </header>

      <div id="top" className="mx-auto max-w-6xl px-5 py-9 md:px-8 md:py-12">
        <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold text-red-700">Peshawar donor coordination</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">A little help, right on time.</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--muted-foreground)]">Post a blood request or add yourself as a donor. Your entries stay in this browser.</p>
          </div>
          <div className="flex gap-3">
            <div className="min-w-32 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"><p className="text-xs text-[var(--muted-foreground)]">Open requests</p><p className="mt-1 text-2xl font-bold">{openCount}</p></div>
            <div className="min-w-32 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"><p className="text-xs text-[var(--muted-foreground)]">Local donors</p><p className="mt-1 text-2xl font-bold">{donors.length}</p></div>
          </div>
        </div>

        <div className="mb-5 flex gap-2 border-b border-[var(--border)]">
          <button onClick={() => setTab("requests")} className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${tab === "requests" ? "border-red-700 text-red-700" : "border-transparent text-[var(--muted-foreground)]"}`}><Activity size={16} /> Blood requests</button>
          <button onClick={() => setTab("donors")} className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${tab === "donors" ? "border-red-700 text-red-700" : "border-transparent text-[var(--muted-foreground)]"}`}><Users size={16} /> Donors</button>
        </div>

        {tab === "requests" ? (
          <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
            <section className="h-fit rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-semibold"><Plus size={18} className="text-red-700" /> Post a blood request</h2>
              <form onSubmit={addRequest} className="mt-5 space-y-3">
                <label className="block text-xs font-medium">Patient or contact name<input required name="patient" className={`${fieldClass} mt-1.5`} placeholder="Name" /></label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-medium">Blood group<select name="bloodGroup" className={`${fieldClass} mt-1.5`}>{groups.map((group) => <option key={group}>{group}</option>)}</select></label>
                  <label className="block text-xs font-medium">Units needed<input required name="units" type="number" min="1" max="10" defaultValue="1" className={`${fieldClass} mt-1.5`} /></label>
                </div>
                <label className="block text-xs font-medium">Hospital or area<input required name="hospital" className={`${fieldClass} mt-1.5`} placeholder="e.g. Lady Reading Hospital" /></label>
                <label className="block text-xs font-medium">Phone number<input required name="contact" type="tel" className={`${fieldClass} mt-1.5`} placeholder="Contact number" /></label>
                <button className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white transition hover:bg-red-800"><Plus size={16} /> Save request on this device</button>
              </form>
            </section>
            <section className="space-y-3">
              <h2 className="font-semibold">Recent requests</h2>
              {!requests.length ? <div className="grid min-h-52 place-items-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card)] p-8 text-center"><div><span className="mx-auto grid size-11 place-items-center rounded-full bg-red-50 text-red-700"><Heart size={20} /></span><p className="mt-3 font-semibold">No requests yet</p><p className="mt-1 text-sm text-[var(--muted-foreground)]">New requests will appear here.</p></div></div> : requests.map((item) => (
                <article key={item.id} className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm sm:p-5">
                  <div className="flex items-start justify-between gap-4"><div><div className="flex flex-wrap items-center gap-2"><span className="rounded-lg bg-red-50 px-2.5 py-1 text-sm font-bold text-red-800">{item.bloodGroup}</span><span className="text-xs text-[var(--muted-foreground)]">{item.units} {item.units === 1 ? "unit" : "units"}</span>{item.fulfilled && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">Fulfilled</span>}</div><h3 className="mt-3 font-semibold">{item.patient}</h3><p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--muted-foreground)]"><MapPin size={14} />{item.hospital}</p><a href={`tel:${item.contact}`} className="mt-2 inline-block text-sm font-medium text-red-700">{item.contact}</a><p className="mt-2 text-xs text-[var(--muted-foreground)]">Added {new Date(item.createdAt).toLocaleDateString()}</p></div>
                    <div className="flex gap-1"><button title={item.fulfilled ? "Mark open" : "Mark fulfilled"} onClick={() => setRequests((all) => all.map((r) => r.id === item.id ? { ...r, fulfilled: !r.fulfilled } : r))} className="grid size-9 place-items-center rounded-lg text-emerald-700 hover:bg-emerald-50"><Check size={17} /></button><button title="Delete request" onClick={() => setRequests((all) => all.filter((r) => r.id !== item.id))} className="grid size-9 place-items-center rounded-lg text-[var(--muted-foreground)] hover:bg-red-50 hover:text-red-700"><Trash2 size={16} /></button></div>
                  </div>
                </article>
              ))}
            </section>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
            <section className="h-fit rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-semibold"><Plus size={18} className="text-red-700" /> Register as a donor</h2>
              <form onSubmit={addDonor} className="mt-5 space-y-3">
                <label className="block text-xs font-medium">Your name<input required name="name" className={`${fieldClass} mt-1.5`} placeholder="Full name" /></label>
                <label className="block text-xs font-medium">Blood group<select name="bloodGroup" className={`${fieldClass} mt-1.5`}>{groups.map((group) => <option key={group}>{group}</option>)}</select></label>
                <label className="block text-xs font-medium">Area<input required name="area" className={`${fieldClass} mt-1.5`} placeholder="e.g. University Town" /></label>
                <label className="block text-xs font-medium">Phone number<input required name="contact" type="tel" className={`${fieldClass} mt-1.5`} placeholder="Contact number" /></label>
                <button className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white transition hover:bg-red-800"><Plus size={16} /> Save donor on this device</button>
              </form>
            </section>
            <section className="space-y-3">
              <h2 className="font-semibold">Donor list</h2>
              {!donors.length ? <div className="grid min-h-52 place-items-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card)] p-8 text-center"><div><span className="mx-auto grid size-11 place-items-center rounded-full bg-red-50 text-red-700"><Users size={20} /></span><p className="mt-3 font-semibold">No donors yet</p><p className="mt-1 text-sm text-[var(--muted-foreground)]">Add a donor to start your local directory.</p></div></div> : donors.map((donor) => (
                <article key={donor.id} className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm"><div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-red-50 font-bold text-red-800">{donor.bloodGroup}</span><div><h3 className="font-semibold">{donor.name}</h3><p className="mt-1 flex items-center gap-1 text-sm text-[var(--muted-foreground)]"><MapPin size={13} />{donor.area}</p><a href={`tel:${donor.contact}`} className="mt-1 inline-block text-sm text-red-700">{donor.contact}</a></div></div><button title="Remove donor" onClick={() => setDonors((all) => all.filter((d) => d.id !== donor.id))} className="grid size-9 shrink-0 place-items-center rounded-lg text-[var(--muted-foreground)] hover:bg-red-50 hover:text-red-700"><Trash2 size={16} /></button></article>
              ))}
            </section>
          </div>
        )}

        <footer className="mt-8 flex flex-wrap items-center justify-center gap-2 border-t border-[var(--border)] pt-5 text-center text-xs text-[var(--muted-foreground)]"><ArrowDownToLine size={14} /> Saved only in this browser. Clearing browser data removes these entries. Use this demo for coordination practice, not medical advice.</footer>
      </div>
    </main>
  );
}
