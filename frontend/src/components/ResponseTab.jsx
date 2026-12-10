import React from "react";
import LeafletMap from "./LeafletMap";

export default function ResponseTab({
  bays,
  incidents,
  onAcknowledge,
  onOpenSnapshotModal
}) {
  const activeBay = bays.find((b) => Number(b.alert_level || 0) >= 2) || null;
  const activeIncident =
    incidents.find((inc) => !inc.acknowledged_at && Number(inc.alert_level) >= 2) ||
    incidents.find((inc) => !inc.acknowledged_at) ||
    null;

  const lat = Number(activeBay?.registered_lat || 19.076);
  const lng = Number(activeBay?.registered_lng || 72.8777);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-400/80">
            Incident Command / Response
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">Emergency response</h1>
          <p className="text-sm text-emerald-100/60">
            Review the node location, inspect the ESP32-CAM snapshot, and acknowledge the dispatch.
          </p>
        </div>
        <span className="rounded-full border border-emerald-700 bg-[#09130f] px-3 py-1 font-mono text-xs text-emerald-300">
          VERIFY BEFORE DISPATCH
        </span>
      </div>

      {!activeBay && !activeIncident ? (
        <section className="rounded-xl border-l-4 border-l-emerald-500 border border-emerald-900/60 bg-[#09130f] p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400 font-bold">
              &#10003;
            </span>
            <div>
              <p className="text-[11px] font-mono uppercase text-emerald-400">
                System Status
              </p>
              <h2 className="text-lg font-bold text-white">No active project alert</h2>
              <p className="mt-1 text-sm text-emerald-100/70">
                There is no bay currently reporting a Level 2 or Level 3 event. Trigger a scenario or send live telemetry to coordinate response here.
              </p>
              <p className="mt-2 font-mono text-xs text-emerald-400">
                &#9679; Monitoring fleet ({bays.length} bays)
              </p>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-xl border-l-4 border-l-red-500 border border-red-500/50 bg-red-950/20 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-red-500/20 px-2 py-0.5 font-mono text-xs font-bold text-red-300">
                  LEVEL {activeBay?.alert_level || activeIncident?.alert_level} ACTIVE
                </span>
                {(activeBay?.classification === "spreading_fire" ||
                  activeIncident?.classification === "spreading_fire") && (
                  <span className="rounded bg-red-600 px-2 py-0.5 font-mono text-xs font-bold text-white">
                    SPREADING
                  </span>
                )}
              </div>
              <h2 className="mt-2 text-xl font-bold text-white">
                Bay {activeBay?.bay_code || activeIncident?.bay_code} &mdash;{" "}
                <span className="font-mono text-red-300">
                  {activeBay?.classification || activeIncident?.classification}
                </span>
              </h2>
              <p className="mt-1 text-xs text-red-100/80">
                MQ-135: {activeBay?.mq135_raw ?? "--"} ppm &middot; MQ-4:{" "}
                {activeBay?.mq4_raw ?? "--"} ppm &middot; Temp:{" "}
                {activeBay?.temp_c != null ? `${Number(activeBay.temp_c).toFixed(1)}°C` : "--"}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {activeIncident && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenSnapshotModal(activeIncident)}
                    className="rounded-lg border border-red-400/50 bg-[#09130f] px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-950/50"
                  >
                    Inspect ESP32-CAM Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => onAcknowledge(activeIncident.id)}
                    className="rounded-lg bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950"
                  >
                    Acknowledge / I am at the scene
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 border-t border-red-500/30 pt-4 text-xs">
            <div>
              <div className="font-mono uppercase text-red-300/80 mb-1">
                Reported Node Position
              </div>
              <p className="font-mono text-white">
                Lat {lat.toFixed(5)}, Lng {lng.toFixed(5)} (Registered Bay Location)
              </p>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-block font-mono text-emerald-300 hover:underline"
              >
                Open in Google Maps ↗
              </a>
            </div>
            <div>
              <div className="font-mono uppercase text-red-300/80 mb-1">
                Response Checklist
              </div>
              <ol className="list-decimal list-inside space-y-0.5 text-red-100/80">
                <li>Verify bay camera snapshot &amp; localized gas/heat values.</li>
                <li>Dispatch watchman to Floor {activeBay?.floor || "B2"} &amp; acknowledge within 60s.</li>
                <li>For confirmed fire, escalate &amp; dial Fire Services at 101.</li>
              </ol>
            </div>
          </div>
        </section>
      )}

      <div className="rounded-xl border border-emerald-900/60 bg-[#09130f] px-4 py-3 text-xs text-emerald-100/80">
        <strong>Response reminder:</strong> Verify the reported bay and conditions before dispatch. For a confirmed fire in India, contact Fire Services at{" "}
        <a href="tel:101" className="font-mono font-bold text-emerald-400 underline">
          101
        </a>
        .
      </div>

      <section className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono uppercase text-emerald-400/70">
              Node Location
            </p>
            <h2 className="text-base font-semibold text-white">
              Configured GPS position
            </h2>
          </div>
          <span className="font-mono text-xs text-emerald-300/60">
            {activeBay ? `Bay ${activeBay.bay_code} · Zoom 17` : "Mumbai · Default view"}
          </span>
        </div>

        <LeafletMap
          center={[lat, lng]}
          zoom={activeBay ? 17 : 12}
          markers={[
            {
              lat,
              lng,
              tone: activeBay ? "emergency" : "bay",
              popupHtml: activeBay
                ? `<strong>ALERT: ${activeBay.bay_code}</strong><br/>${activeBay.classification}`
                : "<strong>ParkGuard Base Node (B2-04)</strong>"
            }
          ]}
          heightClass="h-80"
          ariaLabel="Emergency response node GPS map"
        />

        <p className="text-xs text-emerald-200/50">
          The pin uses the bay&apos;s registered coordinates in PostgreSQL. Confirm physical access before sending responders.
        </p>
      </section>
    </div>
  );
}
