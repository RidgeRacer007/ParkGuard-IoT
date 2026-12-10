import React from "react";

const LEVEL_BADGES = {
  1: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  2: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  3: "bg-red-500/20 text-red-300 border-red-500/50"
};

export default function EscalationTable({
  incidents,
  onSelectIncident,
  onAcknowledge
}) {
  return (
    <div className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-[11px] font-mono uppercase text-emerald-400/70">
            Your Project
          </p>
          <h2 className="text-base font-semibold text-white">
            Incident &amp; Escalation Queue (Watchman &rarr; Manager)
          </h2>
          <p className="text-xs text-emerald-100/60">
            Click any row to inspect the ESP32-CAM snapshot
          </p>
        </div>
        <span className="font-mono text-xs text-emerald-300/70">
          {incidents.filter((i) => !i.acknowledged_at).length} unacknowledged
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-emerald-900/60 font-mono text-xs uppercase text-emerald-300/60">
            <tr>
              <th className="py-2.5 pr-4">Created</th>
              <th className="py-2.5 pr-4">Bay</th>
              <th className="py-2.5 pr-4">Level</th>
              <th className="py-2.5 pr-4">Classification</th>
              <th className="py-2.5 pr-4">Escalation</th>
              <th className="py-2.5 pr-4">Photo</th>
              <th className="py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-emerald-950">
            {incidents.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-emerald-200/40">
                  No project incidents recorded yet. Run a scenario in Scenarios tab to test.
                </td>
              </tr>
            ) : (
              incidents.map((inc) => {
                const isAcked = Boolean(inc.acknowledged_at);
                const ageSec = Math.floor(
                  (Date.now() - new Date(inc.created_at).getTime()) / 1000
                );
                const stage = isAcked
                  ? "Resolved"
                  : inc.escalated_to === "manager" || ageSec >= 60
                  ? "Manager Escalated"
                  : `Watchman (${Math.max(0, 60 - ageSec)}s)`;

                return (
                  <tr
                    key={inc.id}
                    onClick={() => onSelectIncident(inc)}
                    className="cursor-pointer hover:bg-emerald-950/40 transition-colors"
                  >
                    <td className="py-2.5 pr-4 font-mono text-xs text-emerald-100/80 whitespace-nowrap">
                      {new Date(inc.created_at).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold text-white">
                      {inc.bay_code || `Bay #${inc.bay_id}`}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`px-2 py-0.5 rounded-full font-mono text-xs border ${
                          LEVEL_BADGES[inc.alert_level] ||
                          "bg-emerald-950 text-emerald-200 border-emerald-800"
                        }`}
                      >
                        L{inc.alert_level}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-emerald-100">
                      {inc.classification}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs">
                      <span
                        className={
                          isAcked
                            ? "text-emerald-400"
                            : stage.includes("Manager")
                            ? "text-red-400 font-semibold"
                            : "text-amber-300"
                        }
                      >
                        {stage}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-emerald-400">
                      {inc.photo_url || inc.photo_s3_key ? "View JPEG" : "Pending"}
                    </td>
                    <td
                      className="py-2.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isAcked ? (
                        <span className="font-mono text-xs text-emerald-300/50">
                          Ack&apos;d by {inc.acknowledged_by_email || "Staff"}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAcknowledge(inc.id)}
                          className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1 text-xs font-semibold text-slate-950"
                        >
                          Acknowledge
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
