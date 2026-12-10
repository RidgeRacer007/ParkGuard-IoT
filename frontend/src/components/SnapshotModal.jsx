import React from "react";

export default function SnapshotModal({ incident, onClose, onAcknowledge }) {
  if (!incident) return null;

  const photoSrc =
    incident.photo_url ||
    (incident.photo_s3_key ? `/uploads/${incident.photo_s3_key}` : null);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-emerald-700/60 bg-[#09130f] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-emerald-900/60 pb-3">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-emerald-400/80">
              ESP32-CAM Alarm Snapshot
            </span>
            <h3 className="text-lg font-bold text-white">
              {incident.bay_code || `Bay #${incident.bay_id}`} &mdash;{" "}
              <span className="font-mono text-amber-300">
                {incident.classification}
              </span>
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-emerald-800 px-2.5 py-1 font-mono text-xs text-emerald-200 hover:bg-emerald-950"
          >
            Close
          </button>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-emerald-900/60 bg-[#050a08]">
          {photoSrc ? (
            <img
              src={photoSrc}
              alt={`ESP32-CAM capture for ${incident.bay_code}`}
              className="w-full max-h-80 object-contain"
            />
          ) : (
            <div className="flex h-56 flex-col items-center justify-center text-center p-6 text-emerald-200/70">
              <p className="text-sm font-medium text-white">
                No ESP32-CAM snapshot attached yet
              </p>
              <p className="mt-1 text-xs text-emerald-200/60">
                Camera triggers automatically when a bay enters Level 2 (Alarm) or Level 3 (Emergency), uploading to S3 or local /uploads.
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-200/60">
          <div className="flex flex-wrap items-center gap-2 font-mono">
            <span>Captured: {new Date(incident.created_at).toLocaleString()}</span>
            {photoSrc && photoSrc.startsWith("https://") && (
              <a
                href={photoSrc}
                target="_blank"
                rel="noreferrer"
                className="rounded border border-emerald-700/80 bg-emerald-950/60 px-2 py-0.5 text-[11px] text-emerald-300 hover:border-emerald-400"
              >
                S3 Pre-Signed HTTPS ↗
              </a>
            )}
          </div>
          {incident.id && !incident.acknowledged_at && (
            <button
              type="button"
              onClick={() => {
                onAcknowledge(incident.id);
                onClose();
              }}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950"
            >
              Acknowledge / I am at the scene
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
