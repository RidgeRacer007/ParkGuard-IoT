import React, { useState } from "react";
import { api } from "../api/client";

export default function PhoneToolsTab({ authenticated }) {
  const [gpsStatus, setGpsStatus] = useState("Waiting for a location request.");
  const [gpsResult, setGpsResult] = useState(null);

  function handleShareLocation() {
    if (!navigator.geolocation) {
      setGpsStatus("Geolocation is not supported in this browser.");
      return;
    }

    setGpsStatus("Requesting browser GPS coordinates...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const payload = {
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracy_m: Math.round(pos.coords.accuracy)
        };

        if (authenticated) {
          try {
            const res = await api.sendPhoneLocation(payload);
            setGpsResult(res);
            setGpsStatus("Location shared with ParkGuard API.");
            return;
          } catch (err) {
            setGpsStatus(`Saved locally (API note: ${err.message}).`);
          }
        } else {
          setGpsStatus("Location captured locally (Simulator mode).");
        }

        setGpsResult({
          source: "phone GPS (browser)",
          ...payload,
          recorded_at: new Date().toISOString()
        });
      },
      (err) => {
        setGpsStatus(`Location permission denied or unavailable: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-400/80">
            Optional Browser Tool
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            Phone GPS tracker
          </h1>
          <p className="text-sm text-emerald-100/60">
            Browser geolocation utility for watchman routing.
          </p>
        </div>
        <span className="rounded-full border border-emerald-700 bg-[#09130f] px-3 py-1 font-mono text-xs text-emerald-300">
          LOCATION PERMISSION REQUIRED
        </span>
      </div>

      <section className="max-w-2xl">
        <article className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-mono uppercase text-emerald-400/70">
                Routing Utility
              </p>
              <h2 className="text-lg font-semibold text-white">
                Phone as GPS tracker
              </h2>
            </div>
            <span className="font-mono text-xl text-emerald-400">&#8982;</span>
          </div>

          <p className="text-xs text-emerald-100/70">
            Shares this browser&apos;s position for watchman routing without altering fixed sensor bay coordinates in PostgreSQL.
          </p>

          <button
            type="button"
            onClick={handleShareLocation}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950"
          >
            Share my location once
          </button>

          <p className="font-mono text-xs text-emerald-300/80">{gpsStatus}</p>

          <pre className="overflow-x-auto rounded-lg border border-emerald-950 bg-[#050a08] p-3 font-mono text-xs text-emerald-200/80">
            {gpsResult ? JSON.stringify(gpsResult, null, 2) : "No phone location shared yet."}
          </pre>
        </article>
      </section>
    </div>
  );
}
