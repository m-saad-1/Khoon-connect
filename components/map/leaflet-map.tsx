"use client";

import { MapContainer, Marker, Popup, TileLayer, CircleMarker } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface MapHospital {
  name: string;
  area: string;
  latitude: number;
  longitude: number;
}

export interface MapDonor {
  first_name: string;
  blood_group: string;
  area: string;
  latitude: number | null;
  longitude: number | null;
}

const hospitalIcon = L.divIcon({
  className: "",
  html: '<div style="background:#b91c1c;color:white;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;border:3px solid white;box-shadow:0 2px 6px #0005;font-weight:bold">+</div>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

export default function LeafletMap({
  hospitals,
  donors,
}: {
  hospitals: MapHospital[];
  donors: MapDonor[];
}) {
  return (
    <MapContainer
      center={[34.0151, 71.5249]}
      zoom={12}
      scrollWheelZoom
      className="h-full min-h-80 w-full rounded-2xl"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {hospitals.map((hospital) => (
        <Marker
          key={hospital.name}
          position={[hospital.latitude, hospital.longitude]}
          icon={hospitalIcon}
        >
          <Popup>
            <strong>{hospital.name}</strong>
            <br />
            {hospital.area}
          </Popup>
        </Marker>
      ))}
      {donors
        .filter(
          (donor): donor is MapDonor & { latitude: number; longitude: number } =>
            donor.latitude !== null && donor.longitude !== null,
        )
        .map((donor, index) => (
          <CircleMarker
            key={`${donor.first_name}-${index}`}
            center={[donor.latitude, donor.longitude]}
            radius={6}
            pathOptions={{ color: "#b91c1c", fillColor: "#ef4444", fillOpacity: 0.65 }}
          >
            <Popup>
              {donor.first_name} · {donor.blood_group}
              <br />
              {donor.area}
            </Popup>
          </CircleMarker>
        ))}
    </MapContainer>
  );
}
