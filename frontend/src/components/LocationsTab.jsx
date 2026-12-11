import React, { useMemo, useState } from "react";
import { MUMBAI_HOTSPOTS } from "../data/referenceData";
import LeafletMap from "./LeafletMap";

const BAY_FALLBACK_IMAGES = {
  "B2-04": "/assets/incidents/b2-04-vehicle-fire.png",
  "B2-05": "/assets/incidents/b2-05-cng-leak.jpg",
  "EV-B1-02": "/assets/incidents/ev-b1-02-thermal.jpg",
  "ENTRY-01": "/assets/incidents/entry-01-exhaust.jpg"
};

const TONE_BADGE = {
  emergency: { color: "#ef4444", label: "LEVEL 3 EMERGENCY", cls: "text-red-300 border-red-700 bg-red-950/50" },
  alarm: { color: "#f97316", label: "LEVEL 2 ALARM", cls: "text-orange-300 border-orange-700 bg-orange-950/50" },
  warning: { color: "#f59e0b", label: "LEVEL 1 WARNING", cls: "text-amber-300 border-amber-700 bg-amber-950/50" },
  normal: { color: "#10b981", label: "LEVEL 0 NORMAL", cls: "text-emerald-300 border-emerald-700 bg-emerald-950/50" }
};

function baySeverityTone(bay) {
  const lvl = Number(bay.alert_level ?? 0);
  if (lvl >= 3) return "emergency";
  if (lvl === 2) return "alarm";
  if (lvl === 1) return "warning";
  return "normal";
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildHoverCardHtml({ title, subtitle, meta, badgeColor, badgeText, image }) {
  return `
    <div style="background:#09130f;color:#ecfdf5;font-family:Inter,system-ui,sans-serif;">
      ${
        image
          ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(title)}" style="width:100%;height:118px;object-fit:cover;display:block;border-bottom:1px solid #064e3b;" />`
          : ""
      }
      <div style="padding:10px 12px;">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
          <span style="width:8px;height:8px;border-radius:50%;background:${badgeColor};display:inline-block;"></span>
          <span style="font-family:ui-monospace,monospace;font-size:10px;font-weight:700;color:${badgeColor};">${escapeHtml(badgeText)}</span>
        </div>
        <div style="font-size:13px;font-weight:700;color:#ffffff;line-height:1.3;">${escapeHtml(title)}</div>
        <div style="font-size:11px;color:#a7f3d0b3;margin-top:2px;">${escapeHtml(subtitle)}</div>
        ${
          meta
            ? `<div style="font-family:ui-monospace,monospace;font-size:10px;color:#6ee7b7;margin-top:4px;">${escapeHtml(meta)}</div>`
            : ""
        }
      </div>
    </div>
  `;
}

export default function LocationsTab({ bays }) {
  const markers = useMemo(() => {
    const hotspotMarkers = MUMBAI_HOTSPOTS.map((h) => {
      const tone = h.severity || "warning";
      const badge = TONE_BADGE[tone] || TONE_BADGE.warning;
      const hoverHtml = buildHoverCardHtml({
        title: `${h.num} · ${h.title}`,
        subtitle: h.place,
        meta: `${h.date} · ${h.source}`,
        badgeColor: badge.color,
        badgeText: h.levelLabel || badge.label,
        image: h.image
      });
      return {
        id: `hotspot-${h.num}`,
        lat: h.lat,
        lng: h.lng,
        tone,
        title: `${h.num} · ${h.title}`,
        subtitle: h.place,
        meta: `${h.date} · ${h.source}`,
        image: h.image,
        badge,
        sourceUrl: h.url,
        hoverHtml,
        popupHtml: hoverHtml
      };
    });

    const bayMarkers = bays
      .filter((b) => b.registered_lat != null && b.registered_lng != null)
      .map((b) => {
        const tone = baySeverityTone(b);
        const badge = TONE_BADGE[tone] || TONE_BADGE.normal;
        const image =
          b.photo_url ||
          BAY_FALLBACK_IMAGES[b.bay_code] ||
          "/assets/incidents/b2-04-vehicle-fire.png";
        const meta = `MQ135 ${b.mq135_raw ?? "--"} ppm · MQ4 ${b.mq4_raw ?? "--"} ppm · ${
          b.temp_c ?? "--"
        }°C`;
        const hoverHtml = buildHoverCardHtml({
          title: `Bay ${b.bay_code} (Floor ${b.floor || "B2"})`,
          subtitle: `Status: ${(b.classification || "normal").replace(/_/g, " ")}`,
          meta,
          badgeColor: badge.color,
          badgeText: `${badge.label}${b.photo_url ? " · S3 PRESIGNED" : ""}`,
          image
        });
        return {
          id: `bay-${b.bay_code}`,
          lat: Number(b.registered_lat),
          lng: Number(b.registered_lng),
          tone,
          title: `Bay ${b.bay_code} (Floor ${b.floor || "B2"})`,
          subtitle: `Classification: ${(b.classification || "normal").replace(/_/g, " ")}`,
          meta,
          image,
          badge,
          hoverHtml,
          popupHtml: hoverHtml
        };
      });

    return [...hotspotMarkers, ...bayMarkers];
  }, [bays]);

  const [hoveredSpot, setHoveredSpot] = useState(null);
  const activeSpot = hoveredSpot || markers[markers.length - 1] || markers[0];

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
            Hover over any severity-colored dot on the map to inspect the real-life CCTV / incident snapshot and telemetry.
          </p>
        </div>
        <span className="rounded-full border border-emerald-700 bg-[#09130f] px-3 py-1 font-mono text-xs text-emerald-300">
          HOVER DOTS FOR CCTV PHOTOS
        </span>
      </div>

      {/* Severity Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-800/70 bg-emerald-950/30 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono">
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <span className="h-3 w-3 rounded-full bg-[#10b981]" />
            L0 Normal
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <span className="h-3 w-3 rounded-full bg-[#f59e0b]" />
            L1 Warning / Exhaust
          </span>
          <span className="inline-flex items-center gap-1.5 text-orange-300">
            <span className="h-3 w-3 rounded-full bg-[#f97316]" />
            L2 Alarm (CNG / EV)
          </span>
          <span className="inline-flex items-center gap-1.5 text-red-300">
            <span className="h-3 w-3 rounded-full bg-[#ef4444]" />
            L3 Emergency Fire
          </span>
        </div>
        <span className="font-mono text-[11px] text-emerald-200/70">
          Hover or click any map marker
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <LeafletMap
            center={[19.04, 72.85]}
            zoom={11}
            markers={markers}
            heightClass="h-96"
            ariaLabel="Map of reported fire incidents and registered bays in Mumbai"
            onHoverMarker={(m) => setHoveredSpot(m)}
          />
        </div>

        {/* Live Hovered Spot Photo Inspector */}
        {activeSpot && (
          <aside className="rounded-xl border border-emerald-800/70 bg-[#09130f] overflow-hidden flex flex-col justify-between">
            <div>
              <div className="relative bg-[#050a08]">
                <img
                  src={activeSpot.image}
                  alt={activeSpot.title}
                  className="h-52 w-full object-cover"
                />
                <span
                  className={`absolute top-3 left-3 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold backdrop-blur ${activeSpot.badge.cls}`}
                >
                  {activeSpot.badge.label}
                </span>
              </div>
              <div className="p-4 space-y-2">
                <p className="font-mono text-[10px] uppercase text-emerald-400/80">
                  {hoveredSpot ? "Hovered Map Marker" : "Selected Incident Pin"}
                </p>
                <h2 className="text-base font-bold text-white">{activeSpot.title}</h2>
                <p className="text-xs text-emerald-100/75">{activeSpot.subtitle}</p>
                <p className="font-mono text-[11px] text-emerald-300/80">{activeSpot.meta}</p>
              </div>
            </div>
            <div className="border-t border-emerald-900/60 px-4 py-3 flex items-center justify-between font-mono text-[11px] text-emerald-200/70">
              <span>
                {activeSpot.lat.toFixed(4)}, {activeSpot.lng.toFixed(4)}
              </span>
              <a
                href={`https://www.openstreetmap.org/?mlat=${activeSpot.lat}&mlon=${activeSpot.lng}#map=16/${activeSpot.lat}/${activeSpot.lng}`}
                target="_blank"
                rel="noreferrer"
                className="text-emerald-400 hover:underline"
              >
                Open OSM ↗
              </a>
            </div>
          </aside>
        )}
      </div>

      {/* Registered Sensor Nodes */}
      <section className="space-y-3">
        <div>
          <p className="text-[11px] font-mono uppercase text-emerald-400/70">
            Your Project (RustFS S3 Snapshots Attached)
          </p>
          <h2 className="text-lg font-semibold text-white">
            Registered sensor nodes
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {bays.map((b) => {
            const tone = baySeverityTone(b);
            const badge = TONE_BADGE[tone] || TONE_BADGE.normal;
            const img =
              b.photo_url ||
              BAY_FALLBACK_IMAGES[b.bay_code] ||
              "/assets/incidents/b2-04-vehicle-fire.png";
            return (
              <div
                key={b.id}
                onMouseEnter={() => {
                  const found = markers.find((m) => m.id === `bay-${b.bay_code}`);
                  if (found) setHoveredSpot(found);
                }}
                className="rounded-xl border border-emerald-900/60 bg-[#09130f] overflow-hidden hover:border-emerald-500/60 transition-colors"
              >
                <img
                  src={img}
                  alt={`CCTV snapshot for ${b.bay_code}`}
                  className="h-32 w-full object-cover border-b border-emerald-900/60"
                />
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-white">{b.bay_code}</h3>
                    <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${badge.cls}`}>
                      Floor {b.floor || "B2"}
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-xs text-emerald-200/70">
                    GPS:{" "}
                    {b.registered_lat != null
                      ? `${Number(b.registered_lat).toFixed(5)}, ${Number(b.registered_lng).toFixed(5)}`
                      : "19.07600, 72.87770"}
                  </p>
                  <p className="mt-1 text-xs text-emerald-100/70">
                    Status: {(b.classification || "normal").replace(/_/g, " ")} (Level {b.alert_level ?? 0})
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Mumbai Hotspot Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {MUMBAI_HOTSPOTS.map((spot) => {
          const badge = TONE_BADGE[spot.severity] || TONE_BADGE.warning;
          return (
            <article
              key={spot.num}
              onMouseEnter={() => {
                const found = markers.find((m) => m.id === `hotspot-${spot.num}`);
                if (found) setHoveredSpot(found);
              }}
              className="rounded-xl border border-emerald-900/60 bg-[#09130f] overflow-hidden flex flex-col justify-between hover:border-emerald-500/60 transition-colors"
            >
              <div>
                <div className="flex gap-4 p-4">
                  <img
                    src={spot.image}
                    alt={spot.title}
                    className="h-24 w-32 shrink-0 rounded-lg object-cover border border-emerald-900/70"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] ${badge.cls}`}>
                        {spot.levelLabel}
                      </span>
                      <span className="text-amber-300/90">{spot.date}</span>
                    </div>
                    <h3 className="mt-1.5 text-base font-semibold text-white">{spot.title}</h3>
                    <p className="mt-1 text-xs text-emerald-100/70">&#8982; {spot.place}</p>
                    <p className="mt-1 font-mono text-[11px] text-emerald-300/60">
                      {spot.lat.toFixed(5)}, {spot.lng.toFixed(5)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-emerald-900/50 px-4 py-3 text-xs">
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
          );
        })}
      </section>
    </div>
  );
}
