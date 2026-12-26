"use client";

import type { RunBucket } from "./PredictionForm";

export interface PendingPrediction {
  matchStartSeq: number;
  innings: number;
  over: number;
  bucket: RunBucket;
}

interface PendingPredictionsListProps {
  currentInnings: number;
  currentOver: number;
  predictions: PendingPrediction[];
}

export function PendingPredictionsList({
  currentInnings,
  currentOver,
  predictions,
}: PendingPredictionsListProps) {
  return (
    <div className="mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
          Your Active Predictions (Innings {currentInnings})
        </span>
        <span className="text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
          {predictions.length} active
        </span>
      </div>

      {predictions.length === 0 ? (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          No pending predictions yet. Pick an upcoming over above.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {predictions.map((p) => {
            const isLiveOver = p.over === currentOver + 1;
            return (
              <div
                key={`${p.innings}-${p.over}`}
                className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs"
              >
                <span className="font-mono font-bold tabular-nums text-zinc-800 dark:text-zinc-100">
                  Over {p.over}
                </span>
                <span className="rounded bg-[#009270] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-white">
                  {p.bucket} runs
                </span>
                <span className="text-[10px] font-semibold uppercase text-[#007a5e] dark:text-emerald-400">
                  {isLiveOver ? "In Progress" : "Locked"}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
