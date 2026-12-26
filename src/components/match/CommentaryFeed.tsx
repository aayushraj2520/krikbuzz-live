"use client";

import type { BallData } from "@/types/match";

interface CommentaryFeedProps {
  balls: BallData[];
  summary: { innings: number; text: string } | null;
}

export function CommentaryFeed({ balls, summary }: CommentaryFeedProps) {
  return (
    <div className="space-y-3">
      {summary && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
          <div className="mb-1 text-xs font-bold uppercase tracking-wider text-[#009270] dark:text-emerald-400">
            AI Innings {summary.innings} Highlights
          </div>
          <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
            {summary.text}
          </p>
        </div>
      )}

      {balls.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-[#131316]">
          Waiting for the next delivery...
        </div>
      ) : (
        <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800/80 dark:border-zinc-800 dark:bg-[#131316]">
          {balls.map((ball) => (
            <div key={ball.id} className="flex items-start gap-3 p-3.5">
              <div className="flex flex-col items-center gap-1 pt-0.5">
                <span className="font-mono text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  {ball.over - 1}.{ball.ballInOver}
                </span>
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs font-bold ${
                    ball.isWicket
                      ? "bg-red-600 text-white"
                      : ball.runs === 6
                        ? "bg-[#009270] text-white"
                        : ball.runs === 4
                          ? "bg-emerald-600 text-white"
                          : ball.isExtra
                            ? "bg-amber-500 text-black"
                            : "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
                  }`}
                >
                  {ball.isWicket
                    ? "W"
                    : ball.isExtra
                      ? ball.extraType
                      : ball.runs}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  {ball.bowler} to {ball.batsman}
                </div>
                <p className="mt-0.5 text-sm leading-snug text-zinc-900 dark:text-zinc-100">
                  {ball.commentary ?? (
                    <span className="italic text-zinc-400">
                      Generating AI commentary...
                    </span>
                  )}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
