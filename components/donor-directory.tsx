"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export interface DonorDirectoryRow {
  id: string;
  full_name: string;
  phone: string;
  blood_group: string;
  area: string;
  date_of_birth: string;
  weight_kg: number;
  last_donation_at: string | null;
  is_available: boolean;
  eligible_now: boolean;
  eligibility_reason: string;
}

export function DonorDirectory({ donors }: { donors: DonorDirectoryRow[] }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("all");
  const [area, setArea] = useState("all");
  const [eligibility, setEligibility] = useState("all");
  const areas = useMemo(() => [...new Set(donors.map((donor) => donor.area))].sort(), [donors]);
  const filtered = donors.filter((donor) => {
    const matchesQuery = `${donor.full_name} ${donor.phone} ${donor.area}`.toLowerCase().includes(query.toLowerCase());
    return matchesQuery &&
      (group === "all" || donor.blood_group === group) &&
      (area === "all" || donor.area === area) &&
      (eligibility === "all" || String(donor.eligible_now) === eligibility);
  });

  return (
    <>
      <div className="mb-4 grid gap-3 md:grid-cols-[1fr_150px_180px_170px]">
        <Input aria-label="Search donors" placeholder="Search name, phone, or area" value={query} onChange={(event) => setQuery(event.target.value)} />
        <select aria-label="Filter by blood group" className="h-11 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm" value={group} onChange={(event) => setGroup(event.target.value)}><option value="all">All groups</option>{["O-","O+","A-","A+","B-","B+","AB-","AB+"].map((item) => <option key={item}>{item}</option>)}</select>
        <select aria-label="Filter by area" className="h-11 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm" value={area} onChange={(event) => setArea(event.target.value)}><option value="all">All areas</option>{areas.map((item) => <option key={item}>{item}</option>)}</select>
        <select aria-label="Filter by eligibility" className="h-11 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm" value={eligibility} onChange={(event) => setEligibility(event.target.value)}><option value="all">Any eligibility</option><option value="true">Eligible now</option><option value="false">Not eligible</option></select>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--card)]">
        <table className="w-full min-w-[800px] text-left text-sm">
          <thead className="bg-[var(--muted)] text-xs text-[var(--muted-foreground)]"><tr><th className="px-4 py-3">Donor</th><th className="px-4 py-3">Blood group</th><th className="px-4 py-3">Area</th><th className="px-4 py-3">Last donated</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Eligibility</th></tr></thead>
          <tbody>{filtered.map((donor) => (
            <tr key={donor.id} className="border-t border-[var(--border)]">
              <td className="px-4 py-3"><strong>{donor.full_name}</strong><span className="block text-xs text-[var(--muted-foreground)]">{donor.phone}</span></td>
              <td className="px-4 py-3"><Badge tone="default">{donor.blood_group}</Badge></td>
              <td className="px-4 py-3">{donor.area}</td>
              <td className="px-4 py-3">{donor.last_donation_at ? new Date(donor.last_donation_at).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" }) : "No history"}</td>
              <td className="px-4 py-3"><Badge tone={donor.is_available ? "success" : "muted"}>{donor.is_available ? "Available" : "Paused"}</Badge></td>
              <td className="px-4 py-3"><Badge tone={donor.eligible_now ? "success" : "warning"}>{donor.eligible_now ? "Eligible" : donor.eligibility_reason}</Badge></td>
            </tr>
          ))}</tbody>
        </table>
        {filtered.length === 0 && <p className="p-8 text-center text-sm text-[var(--muted-foreground)]">No donors match these filters.</p>}
      </div>
      <p className="mt-3 text-xs text-[var(--muted-foreground)]">{filtered.length} of {donors.length} donors</p>
    </>
  );
}
