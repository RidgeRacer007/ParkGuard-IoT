import React, { useEffect, useRef, useState } from "react";
import { api } from "../api/client";

export default function PhoneToolsTab({ authenticated }) {
  const [gpsStatus, setGpsStatus] = useState("Waiting for a location request.");
  const [gpsResult, setGpsResult] = useState(null);

  const [micActive, setMicActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micStatus, setMicStatus] = useState("Microphone is off.");

  const audioCtxRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    return () => {
      stopMic();
    };
  }, []);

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

  async function startMic() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicStatus("Microphone API is unavailable in this browser context.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const buffer = new Uint8Array(analyser.fftSize);
      streamRef.current = stream;
      audioCtxRef.current = ctx;
      setMicActive(true);
      setMicStatus("Listening to ambient audio level (browser-only)...");

      const tick = () => {
        analyser.getByteTimeDomainData(buffer);
        let sumSq = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          const norm = (buffer[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / buffer.length);
        const pct = Math.min(100, Math.round(rms * 250));
        setMicLevel(pct);
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (err) {
      setMicStatus(`Microphone permission denied: ${err.message}`);
    }
  }

  function stopMic() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicActive(false);
    setMicLevel(0);
    setMicStatus("Microphone is off.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-400/80">
            Optional Browser Tools
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            Phone GPS &amp; microphone
          </h1>
          <p className="text-sm text-emerald-100/60">
            Two browser utilities for watchman routing and ambient sound level checks.
          </p>
        </div>
        <span className="rounded-full border border-emerald-700 bg-[#09130f] px-3 py-1 font-mono text-xs text-emerald-300">
          BROWSER PERMISSIONS REQUIRED
        </span>
      </div>

      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Phone GPS */}
        <article className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-mono uppercase text-emerald-400/70">
                Optional Routing Demo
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

        {/* Ambient Mic */}
        <article className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-mono uppercase text-emerald-400/70">
                Microphone Demo
              </p>
              <h2 className="text-lg font-semibold text-white">
                Ambient loudness
              </h2>
            </div>
            <span className="font-mono text-xl text-emerald-400">&#9686;</span>
          </div>

          <p className="text-xs text-emerald-100/70">
            Shows a relative microphone RMS level in this browser using the Web Audio API.
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={startMic}
              disabled={micActive}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 px-4 py-2 text-xs font-semibold text-slate-950"
            >
              Start microphone demo
            </button>
            <button
              type="button"
              onClick={stopMic}
              disabled={!micActive}
              className="rounded-lg border border-emerald-800 bg-[#050a08] hover:bg-emerald-950/60 disabled:opacity-45 px-4 py-2 text-xs font-semibold text-emerald-200"
            >
              Stop
            </button>
          </div>

          <p className="font-mono text-xs text-emerald-300/80">{micStatus}</p>

          <div className="space-y-1.5">
            <div className="flex justify-between font-mono text-xs text-emerald-200">
              <span>Relative level</span>
              <span>{micLevel}%</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full border border-emerald-900 bg-[#050a08]">
              <div
                className={`h-full transition-all duration-75 ${
                  micLevel > 75
                    ? "bg-red-500"
                    : micLevel > 40
                    ? "bg-amber-400"
                    : "bg-emerald-500"
                }`}
                style={{ width: `${micLevel}%` }}
              />
            </div>
          </div>
        </article>
      </section>
    </div>
  );
}
