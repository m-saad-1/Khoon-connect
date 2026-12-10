"use client";

import dynamic from "next/dynamic";
import type { MapDonor, MapHospital } from "@/components/map/leaflet-map";

const Map = dynamic(() => import("@/components/map/leaflet-map"), {
  ssr: false,
  loading: () => (
    <div className="grid h-80 place-items-center rounded-2xl bg-[var(--muted)] text-sm text-[var(--muted-foreground)]">
      Loading Peshawar map…
    </div>
  ),
});

export function HospitalMap({
  hospitals,
  donors,
}: {
  hospitals: MapHospital[];
  donors: MapDonor[];
}) {
  return <Map hospitals={hospitals} donors={donors} />;
}
