import React from "react";

const LEVEL_STYLES = {
  0: {
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    card: "border-emerald-900/60 hover:border-emerald-500/60",
    label: "Level 0: Normal"
  },
  1: {
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    card: "border-amber-500/50 bg-amber-950/15",
    label: "Level 1: Warning"
  },
  2: {
    badge: "bg-orange-500/15 text-orange-300 border-orange-500/50",
    card: "border-orange-500/60 bg-orange-950/20",
    label: "Level 2: Alarm"
  },
  3: {
    badge: "bg-red-500/20 text-red-300 border-red-500/70 animate-pulse",
    card: "border-red-500 bg-red-950/30",
    label: "Level 3: Emergency"
  }
};

export default function BayStatusCard({ bay, selected, onSelect }) {
  const level = Number(bay.alert_level ?? 0);
  const style = LEVEL_STYLES[level] || LEVEL_STYLES[0];
  const lastSeen = bay.last_seen_at
    ? new Date(bay.last_seen_at).toLocaleTimeString()
    : "Waiting";

  return (
    <button
      type="button"
      onClick={() => onSelect(bay)}
      className={`w-full text-left rounded-xl border p-4 transition-all bg-[#050a08] ${style.card} ${
        selected ? "ring-2 ring-emerald-400" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-300/60">
            Floor {bay.floor || "B2"}
          </span>
          <h3 className="text-lg font-bold text-white">{bay.bay_code}</h3>
        </div>
        <span className={`px-2.5 py-1 rounded-full font-mono text-[11px] font-semibold border ${style.badge}`}>
          {style.label}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-emerald-100/70">
        <span>
          Event:{" "}
          <strong className="text-white font-mono">
            {bay.classification || "normal"}
          </strong>
        </span>
        <span className="font-mono text-[11px] text-emerald-300/50">Seen {lastSeen}</span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 pt-3 border-t border-emerald-950 text-xs">
        <div>
          <span className="block text-emerald-300/50 text-[11px]">MQ-135</span>
          <span className="font-mono font-semibold text-white">
            {bay.mq135_raw ?? "--"} ppm
          </span>
        </div>
        <div>
          <span className="block text-emerald-300/50 text-[11px]">MQ-4</span>
          <span className="font-mono font-semibold text-white">
            {bay.mq4_raw ?? "--"} ppm
          </span>
        </div>
        <div>
          <span className="block text-emerald-300/50 text-[11px]">Temp</span>
          <span className="font-mono font-semibold text-white">
            {bay.temp_c != null ? `${Number(bay.temp_c).toFixed(1)}°C` : "--"}
          </span>
        </div>
      </div>
    </button>
  );
}
