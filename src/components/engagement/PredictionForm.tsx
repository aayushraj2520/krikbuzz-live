"use client";

export const RUN_BUCKETS = ["0-5", "6-10", "11+"] as const;
export type RunBucket = (typeof RUN_BUCKETS)[number];

interface PredictionFormProps {
  currentInnings: number;
  currentOver: number;
  nextOpenOver: number;
  selectedOver: number;
  bucket: RunBucket;
  isInningsLocked: boolean;
  isSelectedOverLocked: boolean;
  submitting: boolean;
  feedback: { type: "ok" | "err"; text: string } | null;
  onOverChange: (over: number) => void;
  onBucketChange: (bucket: RunBucket) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function PredictionForm({
  currentInnings,
  currentOver,
  nextOpenOver,
  selectedOver,
  bucket,
  isInningsLocked,
  isSelectedOverLocked,
  submitting,
  feedback,
  onOverChange,
  onBucketChange,
  onSubmit,
}: PredictionFormProps) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold">Predict Runs for Next Over</h2>
        <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          Innings {currentInnings} • Completed {currentOver}/5 ov
        </span>
      </div>

      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
        Exact bucket ={" "}
        <span className="font-semibold text-[#007a5e] dark:text-emerald-400">
          +10 pts
        </span>{" "}
        • Adjacent bucket ={" "}
        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
          +3 pts
        </span>{" "}
        (one prediction per over, locked once the over starts)
      </p>

      {isInningsLocked ? (
        <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300">
          Final over of Innings {currentInnings} is already underway. Upcoming
          over predictions open at the start of the next innings.
        </div>
      ) : (
        <form
          onSubmit={onSubmit}
          className="mt-3 flex flex-wrap items-end gap-3"
        >
          <div className="w-28">
            <label
              htmlFor="predict-target-over"
              className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Target Over
            </label>
            <input
              id="predict-target-over"
              type="number"
              min={nextOpenOver}
              max={5}
              value={selectedOver}
              onChange={(e) => onOverChange(Number(e.target.value))}
              className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm tabular-nums outline-none focus:border-[#009270] focus-visible:ring-2 focus-visible:ring-[#009270]/30 dark:border-zinc-700"
            />
          </div>

          <div className="min-w-[200px] flex-1">
            <span
              id="predict-bucket-label"
              className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Runs Bucket
            </span>
            <div
              role="group"
              aria-labelledby="predict-bucket-label"
              className="grid grid-cols-3 gap-2"
            >
              {RUN_BUCKETS.map((b) => (
                <button
                  key={b}
                  type="button"
                  aria-pressed={bucket === b}
                  onClick={() => onBucketChange(b)}
                  className={`rounded-lg border py-2 font-mono text-sm font-bold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
                    bucket === b
                      ? "border-[#009270] bg-[#009270] text-white"
                      : "border-zinc-300 text-zinc-700 hover:border-[#009270] dark:border-zinc-700 dark:text-zinc-200"
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || isSelectedOverLocked}
            className="rounded-lg bg-[#009270] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#007a5e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] disabled:opacity-50"
          >
            {submitting
              ? "Saving..."
              : isSelectedOverLocked
                ? "Locked"
                : "Predict"}
          </button>
        </form>
      )}

      {feedback && (
        <p
          role={feedback.type === "err" ? "alert" : "status"}
          aria-live="polite"
          className={`mt-2.5 text-xs font-medium ${
            feedback.type === "ok"
              ? "text-[#007a5e] dark:text-emerald-400"
              : "text-red-600 dark:text-red-400"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}
