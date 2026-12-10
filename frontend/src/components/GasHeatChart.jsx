import React from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
} from "chart.js";
import { Line } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

export default function GasHeatChart({ bayCode, readings }) {
  const ordered = [...(readings || [])].sort(
    (a, b) => new Date(a.recorded_at) - new Date(b.recorded_at)
  );

  const labels = ordered.map((r) =>
    new Date(r.recorded_at).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    })
  );

  const data = {
    labels,
    datasets: [
      {
        label: "MQ-135 Smoke / VOC (ppm)",
        data: ordered.map((r) => Number(r.mq135_raw)),
        borderColor: "#f97316",
        backgroundColor: "rgba(249, 115, 22, 0.2)",
        tension: 0.3,
        yAxisID: "y"
      },
      {
        label: "MQ-4 Methane / CNG (ppm)",
        data: ordered.map((r) => Number(r.mq4_raw)),
        borderColor: "#34d399",
        backgroundColor: "rgba(52, 211, 153, 0.2)",
        tension: 0.3,
        yAxisID: "y"
      },
      {
        label: "DHT22 Temp (°C)",
        data: ordered.map((r) => Number(r.temp_c)),
        borderColor: "#ef4444",
        backgroundColor: "rgba(239, 68, 68, 0.2)",
        tension: 0.3,
        yAxisID: "y1"
      }
    ]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: {
        labels: { color: "#a7f3d0", boxWidth: 12 }
      }
    },
    scales: {
      x: {
        ticks: { color: "#6ee7b7", maxTicksLimit: 8 },
        grid: { color: "rgba(16, 185, 129, 0.08)" }
      },
      y: {
        type: "linear",
        position: "left",
        ticks: { color: "#6ee7b7" },
        grid: { color: "rgba(16, 185, 129, 0.08)" },
        title: { display: true, text: "Gas (ppm)", color: "#6ee7b7" }
      },
      y1: {
        type: "linear",
        position: "right",
        ticks: { color: "#fca5a5" },
        grid: { drawOnChartArea: false },
        title: { display: true, text: "Temp (°C)", color: "#fca5a5" }
      }
    }
  };

  return (
    <div className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <p className="text-[11px] font-mono uppercase text-emerald-400/70">
            Sensor Telemetry
          </p>
          <h2 className="text-base font-semibold text-white">
            Environmental trends &mdash; {bayCode || "B2-04"}
          </h2>
        </div>
        <span className="font-mono text-xs text-emerald-300/60">
          {ordered.length} samples
        </span>
      </div>
      <div className="h-72 w-full">
        {ordered.length > 0 ? (
          <Line data={data} options={options} />
        ) : (
          <div className="h-full flex items-center justify-center text-sm text-emerald-200/40">
            Waiting for telemetry samples for this bay...
          </div>
        )}
      </div>
    </div>
  );
}
