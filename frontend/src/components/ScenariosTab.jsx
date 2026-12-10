import React from "react";
import { SCENARIO_CARDS, STUDY_BENCHMARKS } from "../data/referenceData";

function evaluateMetrics(reading) {
  const mq135 = Number(reading.mq135_raw);
  const mq4 = Number(reading.mq4_raw);
  const temp = Number(reading.temp_c);
  const humidity = Number(reading.humidity);

  return [
    {
      key: "mq135",
      label: STUDY_BENCHMARKS.mq135.label,
      value: `${mq135} ppm`,
      limitText: `Benchmark ≤ ${STUDY_BENCHMARKS.mq135.normalMax} ppm`,
      pct: Math.min(100, Math.round((mq135 / STUDY_BENCHMARKS.mq135.maxScale) * 100)),
      exceeded: mq135 > STUDY_BENCHMARKS.mq135.normalMax,
      critical: mq135 >= STUDY_BENCHMARKS.mq135.criticalMin,
      basis: STUDY_BENCHMARKS.mq135.basis
    },
    {
      key: "mq4",
      label: STUDY_BENCHMARKS.mq4.label,
      value: `${mq4} ppm`,
      limitText: `Benchmark ≤ ${STUDY_BENCHMARKS.mq4.normalMax} ppm (Leak ≥ ${STUDY_BENCHMARKS.mq4.alarmMin})`,
      pct: Math.min(100, Math.round((mq4 / STUDY_BENCHMARKS.mq4.maxScale) * 100)),
      exceeded: mq4 > STUDY_BENCHMARKS.mq4.normalMax,
      critical: mq4 >= STUDY_BENCHMARKS.mq4.alarmMin,
      basis: STUDY_BENCHMARKS.mq4.basis
    },
    {
      key: "temp",
      label: STUDY_BENCHMARKS.temp.label,
      value: `${temp.toFixed(1)} °C`,
      limitText: `Benchmark ≤ ${STUDY_BENCHMARKS.temp.normalMax} °C (Fire ≥ ${STUDY_BENCHMARKS.temp.criticalMin} °C)`,
      pct: Math.min(100, Math.round((temp / STUDY_BENCHMARKS.temp.maxScale) * 100)),
      exceeded: temp > STUDY_BENCHMARKS.temp.normalMax,
      critical: temp >= STUDY_BENCHMARKS.temp.criticalMin,
      basis: STUDY_BENCHMARKS.temp.basis
    },
    {
      key: "humidity",
      label: STUDY_BENCHMARKS.humidity.label,
      value: `${humidity}%`,
      limitText: `Baseline ${STUDY_BENCHMARKS.humidity.normalMin}–${STUDY_BENCHMARKS.humidity.normalMax}% (Dry alert ≤ ${STUDY_BENCHMARKS.humidity.criticalDrop}%)`,
      pct: Math.min(100, Math.round(humidity)),
      exceeded: humidity < STUDY_BENCHMARKS.humidity.normalMin || humidity > STUDY_BENCHMARKS.humidity.normalMax,
      critical: humidity <= STUDY_BENCHMARKS.humidity.criticalDrop,
      basis: STUDY_BENCHMARKS.humidity.basis
    }
  ];
}

export default function ScenariosTab({
  lastScenarioResult,
  runningAll,
  activeScenarioId,
  completedScenarioIds,
  onRunScenario,
  onRunAllScenarios,
  onStopRunAll,
  onOpenResponse
}) {
  const activeCard =
    SCENARIO_CARDS.find((c) => c.id === (lastScenarioResult?.scenario || "normal")) ||
    SCENARIO_CARDS[0];
  const activeReading = lastScenarioResult?.reading || activeCard.reading;
  const activeMetrics = evaluateMetrics(activeReading);
  const activeLevel =
    lastScenarioResult?.classification?.alert_level ?? activeCard.alert_level;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-400/80">
            Presentation Mode / Benchmark Test Bench
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">Scenario simulator</h1>
          <p className="text-sm text-emerald-100/60">
            Compare Air, Methane Gas, Temperature, and Humidity values against study benchmarks across all 10 scenarios.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {runningAll ? (
            <button
              type="button"
              onClick={onStopRunAll}
              className="rounded-lg border border-red-500/60 bg-red-500/20 hover:bg-red-500/30 px-4 py-2 font-mono text-xs font-semibold text-red-200"
            >
              Stop Sequence ({completedScenarioIds.length}/10)
            </button>
          ) : (
            <button
              type="button"
              onClick={onRunAllScenarios}
              className="rounded-lg bg-emerald-500 hover:bg-emerald-400 px-4 py-2 font-mono text-xs font-bold text-slate-950"
            >
              Run All 10 Scenarios ↗
            </button>
          )}
          <span className="rounded-full border border-emerald-700 bg-[#09130f] px-3 py-1.5 font-mono text-xs text-emerald-300">
            {completedScenarioIds.length}/10 EXECUTED
          </span>
        </div>
      </div>

      {/* Study Benchmarks Reference Strip */}
      <section className="rounded-xl border border-emerald-800/70 bg-[#09130f] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-emerald-300">
            Study-Calibrated Safety Benchmarks (Alert Thresholds)
          </h2>
          <span className="font-mono text-[11px] text-emerald-200/50">
            ASHRAE 62.1 &middot; NFPA 88A / EN 50194 &middot; UL 268 &middot; Hanwei MQ Datasheets
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded-lg border border-emerald-950 bg-[#050a08] p-3">
            <div className="font-mono text-[11px] text-emerald-400">Air / Smoke (MQ-135)</div>
            <div className="mt-1 font-semibold text-white">Normal &le; 280 ppm</div>
            <div className="text-[11px] text-emerald-200/60">Warn &ge; 280 &middot; Fire &ge; 600 ppm</div>
          </div>
          <div className="rounded-lg border border-emerald-950 bg-[#050a08] p-3">
            <div className="font-mono text-[11px] text-emerald-400">Methane / CNG (MQ-4)</div>
            <div className="mt-1 font-semibold text-white">Normal &le; 250 ppm</div>
            <div className="text-[11px] text-emerald-200/60">Leak Alarm &ge; 550&ndash;700 ppm</div>
          </div>
          <div className="rounded-lg border border-emerald-950 bg-[#050a08] p-3">
            <div className="font-mono text-[11px] text-emerald-400">Temperature (DHT22)</div>
            <div className="mt-1 font-semibold text-white">Normal &le; 37.0 &deg;C</div>
            <div className="text-[11px] text-emerald-200/60">EV Fault &ge; 38&deg;C &middot; Fire &ge; 48&deg;C</div>
          </div>
          <div className="rounded-lg border border-emerald-950 bg-[#050a08] p-3">
            <div className="font-mono text-[11px] text-emerald-400">Humidity (DHT22)</div>
            <div className="mt-1 font-semibold text-white">Baseline 40&ndash;65 %</div>
            <div className="text-[11px] text-emerald-200/60">Dry heat/smoke drop &le; 36 %</div>
          </div>
        </div>
      </section>

      {/* 10 Scenario Cards with Live Stats + Benchmark Status */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {SCENARIO_CARDS.map((sc) => {
          const isRunning = activeScenarioId === sc.id;
          const isDone = completedScenarioIds.includes(sc.id);
          const airExceed = sc.reading.mq135_raw > STUDY_BENCHMARKS.mq135.normalMax;
          const gasExceed = sc.reading.mq4_raw > STUDY_BENCHMARKS.mq4.normalMax;
          const tempExceed = sc.reading.temp_c > STUDY_BENCHMARKS.temp.normalMax;
          const humExceed =
            sc.reading.humidity < STUDY_BENCHMARKS.humidity.normalMin ||
            sc.reading.humidity > STUDY_BENCHMARKS.humidity.normalMax;

          return (
            <article
              key={sc.id}
              className={`rounded-xl border p-4 flex flex-col justify-between transition-colors ${
                isRunning
                  ? "border-emerald-400 bg-emerald-950/30 ring-2 ring-emerald-400/60"
                  : isDone
                  ? "border-emerald-600/60 bg-[#09130f]"
                  : "border-emerald-900/60 bg-[#09130f] hover:border-emerald-500/60"
              }`}
            >
              <div>
                <div className="flex items-center justify-between font-mono text-[11px] text-emerald-400/80">
                  <span>
                    {sc.num} &middot; {sc.category}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isRunning && (
                      <span className="rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                        RUNNING
                      </span>
                    )}
                    {!isRunning && isDone && (
                      <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                        DONE
                      </span>
                    )}
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        sc.alert_level >= 3
                          ? "bg-red-500/20 text-red-300"
                          : sc.alert_level === 2
                          ? "bg-orange-500/20 text-orange-300"
                          : sc.alert_level === 1
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-emerald-500/15 text-emerald-300"
                      }`}
                    >
                      {sc.tag}
                    </span>
                  </div>
                </div>
                <h2 className="mt-2 text-base font-semibold text-white">{sc.title}</h2>
                <p className="mt-1 text-xs text-emerald-100/70">{sc.description}</p>

                {/* 4 Sensor Stats vs Benchmarks */}
                <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg border border-emerald-950 bg-[#050a08] p-2.5 font-mono text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-emerald-300/60">Air:</span>
                    <span className={airExceed ? "text-red-300 font-bold" : "text-emerald-300"}>
                      {sc.reading.mq135_raw} ppm{airExceed ? " !" : ""}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-emerald-300/60">Gas:</span>
                    <span className={gasExceed ? "text-orange-300 font-bold" : "text-emerald-300"}>
                      {sc.reading.mq4_raw} ppm{gasExceed ? " !" : ""}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-emerald-300/60">Temp:</span>
                    <span className={tempExceed ? "text-red-300 font-bold" : "text-emerald-300"}>
                      {sc.reading.temp_c.toFixed(1)}°C{tempExceed ? " !" : ""}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-emerald-300/60">RH:</span>
                    <span className={humExceed ? "text-amber-300 font-bold" : "text-emerald-300"}>
                      {sc.reading.humidity}%{humExceed ? " !" : ""}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-emerald-900/50 pt-3">
                <span className="font-mono text-[11px] text-emerald-300/60">
                  {sc.bayCode} &middot; {sc.alert_level === 0 ? "PASS" : `ALERT L${sc.alert_level}`}
                </span>
                <button
                  type="button"
                  onClick={() => onRunScenario(sc)}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 font-mono text-xs font-semibold text-slate-950 transition-colors"
                >
                  Run scenario ↗
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* Active Scenario Benchmark Compliance & Alert Panel */}
      <section className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase text-emerald-400/70">
              Benchmark Evaluation &amp; Alert Verdict ({activeCard.num} &middot; {activeCard.title})
            </p>
            <h2 className="text-base font-semibold text-white">
              {lastScenarioResult
                ? `${lastScenarioResult.scenario} → ${lastScenarioResult.classification?.classification} (Level ${activeLevel})`
                : `Previewing ${activeCard.id} → ${activeCard.classification} (Level ${activeLevel})`}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1 font-mono text-xs font-bold ${
                activeLevel >= 3
                  ? "border-red-500/60 bg-red-500/20 text-red-300"
                  : activeLevel === 2
                  ? "border-orange-500/60 bg-orange-500/20 text-orange-300"
                  : activeLevel === 1
                  ? "border-amber-500/60 bg-amber-500/20 text-amber-300"
                  : "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
              }`}
            >
              {activeLevel === 0 ? "WITHIN BENCHMARK · NO ALERT" : `BENCHMARK EXCEEDED · LEVEL ${activeLevel} ALERT`}
            </span>
            <button
              type="button"
              onClick={onOpenResponse}
              className="rounded-lg border border-emerald-500/50 bg-[#050a08] px-3 py-1.5 font-mono text-xs text-emerald-300 hover:bg-emerald-950/60"
            >
              Open Emergency Response ↗
            </button>
          </div>
        </div>

        <p className="rounded-lg border border-emerald-950 bg-[#050a08] px-3.5 py-2.5 text-xs text-emerald-100/85">
          <strong>Verdict:</strong> {activeCard.benchmarkVerdict}
        </p>

        {/* 4 Benchmark Progress Gauges */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {activeMetrics.map((m) => (
            <div
              key={m.key}
              className="rounded-lg border border-emerald-950 bg-[#050a08] p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">{m.label}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    m.critical
                      ? "bg-red-500/20 text-red-300"
                      : m.exceeded
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-emerald-500/15 text-emerald-300"
                  }`}
                >
                  {m.exceeded ? "EXCEEDED → ALERT" : "WITHIN BENCHMARK"}
                </span>
              </div>
              <div className="flex items-baseline justify-between font-mono text-xs">
                <span className="text-base font-bold text-white">{m.value}</span>
                <span className="text-[11px] text-emerald-200/60">{m.limitText}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-950">
                <div
                  className={`h-full transition-all ${
                    m.critical ? "bg-red-500" : m.exceeded ? "bg-amber-400" : "bg-emerald-500"
                  }`}
                  style={{ width: `${m.pct}%` }}
                />
              </div>
              <div className="text-[10px] text-emerald-200/45">Study basis: {m.basis}</div>
            </div>
          ))}
        </div>

        <pre className="overflow-x-auto rounded-lg border border-emerald-950 bg-[#050a08] p-4 font-mono text-xs text-emerald-200/90">
          {lastScenarioResult
            ? JSON.stringify(lastScenarioResult, null, 2)
            : "Click 'Run scenario ↗' on any card or 'Run All 10 Scenarios ↗' above to execute and inspect the live payload."}
        </pre>
      </section>
    </div>
  );
}
