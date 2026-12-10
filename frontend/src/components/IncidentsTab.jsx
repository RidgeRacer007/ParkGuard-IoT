import React from "react";
import { REPORTED_INCIDENTS } from "../data/referenceData";
import EscalationTable from "./EscalationTable";

export default function IncidentsTab({
  incidents,
  onSelectIncident,
  onAcknowledge
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-400/80">
            Event Log / Reference Library
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            Parking fire incidents &amp; escalation queue
          </h1>
          <p className="text-sm text-emerald-100/60">
            Live project incidents with Watchman &rarr; Manager escalation, plus real-world reference cases.
          </p>
        </div>
        <span className="rounded-full border border-emerald-700 bg-[#09130f] px-3 py-1 font-mono text-xs text-emerald-300">
          LIVE PROJECT + ARCHIVE CASES
        </span>
      </div>

      {/* Live Project Escalation Table */}
      <EscalationTable
        incidents={incidents}
        onSelectIncident={onSelectIncident}
        onAcknowledge={onAcknowledge}
      />

      {/* Historical Reference Cases */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase text-emerald-400/70">
              Public Reports &middot; Context Library
            </p>
            <h2 className="text-lg font-semibold text-white">
              Historical parking fire cases
            </h2>
          </div>
          <span className="text-xs text-emerald-200/50">
            Real-world reference cases only; not live detections at your site.
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {REPORTED_INCIDENTS.map((item) => (
            <article
              key={item.num}
              className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between font-mono text-[11px] text-emerald-400/80">
                  <span>
                    {item.num} &middot; {item.type}
                  </span>
                  <span>{item.date}</span>
                </div>
                <h3 className="mt-2 text-base font-semibold text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs text-emerald-100/70">
                  &#8982; {item.location}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-emerald-900/50 pt-3 text-xs">
                <span className="text-emerald-200/60">Source: {item.source}</span>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-emerald-400 hover:underline"
                >
                  Read report ↗
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
