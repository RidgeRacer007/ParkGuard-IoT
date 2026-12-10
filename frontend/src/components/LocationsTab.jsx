import React from "react";
import { MUMBAI_HOTSPOTS } from "../data/referenceData";
import LeafletMap from "./LeafletMap";

export default function LocationsTab({ bays }) {
  const markers = [
    ...MUMBAI_HOTSPOTS.map((h) => ({
      lat: h.lat,
      lng: h.lng,
      tone: "archive",
      popupHtml: `<strong>${h.num} · ${h.title}</strong><br/>${h.place}<br/><em>${h.date}</em>`
    })),
    ...bays
      .filter((b) => b.registered_lat != null && b.registered_lng != null)
      .map((b) => ({
        lat: Number(b.registered_lat),
        lng: Number(b.registered_lng),
        tone: Number(b.alert_level) >= 2 ? "emergency" : "bay",
        popupHtml: `<strong>Bay ${b.bay_code}</strong> (Floor ${b.floor})<br/>Status: ${
          b.classification || "normal"
        }`
      }))
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-400/80">
            Mumbai / Public Incident Archive &amp; Registered Bays
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            Fire incident locations
          </h1>
          <p className="text-sm text-emerald-100/60">
            Historical Mumbai parking fire hotspots alongside your registered ParkGuard sensor bays.
          </p>
        </div>
        <span className="rounded-full border border-emerald-700 bg-[#09130f] px-3 py-1 font-mono text-xs text-emerald-300">
          ARCHIVE PINS + BAY NODES
        </span>
      </div>

      <div className="rounded-xl border border-emerald-800/70 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-200/80">
        Amber pins mark approximate landmark coordinates from historical Mumbai fire reports; green/red pins mark your registered ParkGuard bays.
      </div>

      <LeafletMap
        center={[19.04, 72.85]}
        zoom={11}
        markers={markers}
        heightClass="h-96"
        ariaLabel="Map of reported fire incidents and registered bays in Mumbai"
      />

      {/* Registered Sensor Nodes */}
      <section className="space-y-3">
        <div>
          <p className="text-[11px] font-mono uppercase text-emerald-400/70">
            Your Project
          </p>
          <h2 className="text-lg font-semibold text-white">
            Registered sensor nodes
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {bays.map((b) => (
            <div
              key={b.id}
              className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">{b.bay_code}</h3>
                <span className="font-mono text-xs text-emerald-400">
                  Floor {b.floor || "B2"}
                </span>
              </div>
              <p className="mt-2 font-mono text-xs text-emerald-200/70">
                GPS:{" "}
                {b.registered_lat != null
                  ? `${Number(b.registered_lat).toFixed(5)}, ${Number(b.registered_lng).toFixed(5)}`
                  : "19.07600, 72.87770"}
              </p>
              <p className="mt-1 text-xs text-emerald-100/60">
                Status: {b.classification || "normal"} (Level {b.alert_level ?? 0})
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Mumbai Hotspot Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {MUMBAI_HOTSPOTS.map((spot) => (
          <article
            key={spot.num}
            className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-4 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between font-mono text-[11px] text-amber-300/90">
                <span>
                  {spot.num} &middot; {spot.type}
                </span>
                <span>{spot.date}</span>
              </div>
              <h3 className="mt-2 text-base font-semibold text-white">{spot.title}</h3>
              <p className="mt-1 text-xs text-emerald-100/70">&#8982; {spot.place}</p>
              <p className="mt-1 font-mono text-[11px] text-emerald-300/60">
                Approx. coordinates: {spot.lat.toFixed(5)}, {spot.lng.toFixed(5)}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-emerald-900/50 pt-3 text-xs">
              <span className="text-emerald-200/60">Source: {spot.source}</span>
              <div className="flex gap-3 font-mono">
                <a
                  href={`https://www.openstreetmap.org/?mlat=${spot.lat}&mlon=${spot.lng}#map=16/${spot.lat}/${spot.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-400 hover:underline"
                >
                  Open map ↗
                </a>
                <a
                  href={spot.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-400 hover:underline"
                >
                  Read report ↗
                </a>
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
