import React from "react";
import { SCENARIO_CARDS } from "../data/referenceData";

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
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-400/80">
            Presentation Mode / Test Bench
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">Scenario simulator</h1>
          <p className="text-sm text-emerald-100/60">
            Run any individual case or execute all 10 scenarios sequentially to verify classification, charts, and escalation.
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

      <div className="rounded-xl border border-emerald-800/70 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-100/80">
        <strong>How this works:</strong> Every scenario updates live bay state, Chart.js trends, the Incident Escalation Queue, and the Response view (calling <code className="font-mono text-emerald-300">POST /api/demo/:scenario</code> when signed in to the backend, or executing directly in Simulator Mode).
      </div>

      {/* 10 Scenario Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {SCENARIO_CARDS.map((sc) => {
          const isRunning = activeScenarioId === sc.id;
          const isDone = completedScenarioIds.includes(sc.id);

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
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-emerald-900/50 pt-3">
                <span className="font-mono text-[11px] text-emerald-300/60">
                  {sc.bayCode} &middot; L{sc.alert_level}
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

      {/* Simulator Output Panel */}
      <section className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase text-emerald-400/70">
              Latest Scenario Response
            </p>
            <h2 className="text-base font-semibold text-white">
              {lastScenarioResult
                ? `${lastScenarioResult.scenario} → ${lastScenarioResult.classification?.classification} (Level ${lastScenarioResult.classification?.alert_level})`
                : "No scenario run yet"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onOpenResponse}
            className="rounded-lg border border-emerald-500/50 bg-[#050a08] px-3 py-1.5 font-mono text-xs text-emerald-300 hover:bg-emerald-950/60"
          >
            Open Emergency Response ↗
          </button>
        </div>

        <pre className="overflow-x-auto rounded-lg border border-emerald-950 bg-[#050a08] p-4 font-mono text-xs text-emerald-200/90">
          {lastScenarioResult
            ? JSON.stringify(lastScenarioResult, null, 2)
            : "Waiting for a scenario… Click 'Run scenario ↗' or 'Run All 10 Scenarios ↗' above."}
        </pre>
      </section>
    </div>
  );
}
