"use client";

import { FiBell, FiBellOff } from "react-icons/fi";
import type { BallData, MatchData } from "@/types/match";
import { RecentBallsStrip } from "./RecentBallsStrip";

interface ScoreboardCardProps {
  match: MatchData;
  recentBalls: BallData[];
  isAdmin: boolean;
  onSimulateBall?: () => void;
  simulating?: boolean;
  alertsSupported?: boolean;
  alertsEnabled?: boolean;
  onToggleAlerts?: () => void;
}

export function ScoreboardCard({
  match,
  recentBalls,
  isAdmin,
  onSimulateBall,
  simulating,
  alertsSupported,
  alertsEnabled,
  onToggleAlerts,
}: ScoreboardCardProps) {
  // 1. Derived state
  const statusSummary = match.resultText
    ? match.resultText
    : match.targetRuns !== null && match.runsNeeded !== null
      ? `${match.battingTeam} need ${match.runsNeeded} run${match.runsNeeded === 1 ? "" : "s"} in ${match.ballsRemaining} ball${match.ballsRemaining === 1 ? "" : "s"} (Target ${match.targetRuns})`
      : match.tossText;

  // 2. Render
  return (
    <section
      aria-label="Live scoreboard"
      className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-[#16161a]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <h1 className="font-semibold text-zinc-800 dark:text-zinc-100">
          {match.title}
        </h1>

        <div className="flex items-center gap-2">
          {alertsSupported && onToggleAlerts && (
            <button
              type="button"
              onClick={onToggleAlerts}
              aria-pressed={alertsEnabled}
              aria-label={
                alertsEnabled ? "Disable wicket alerts" : "Enable wicket alerts"
              }
              title={
                alertsEnabled ? "Wicket alerts ON" : "Enable wicket alerts"
              }
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
                alertsEnabled
                  ? "bg-red-600/15 text-red-600 dark:text-red-400"
                  : "bg-zinc-100 text-zinc-600 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:text-white"
              }`}
            >
              {alertsEnabled ? (
                <FiBell className="h-3 w-3" aria-hidden="true" />
              ) : (
                <FiBellOff className="h-3 w-3" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {alertsEnabled ? "Wicket Alerts" : "Alerts Off"}
              </span>
            </button>
          )}

          {isAdmin && onSimulateBall && (
            <button
              type="button"
              onClick={onSimulateBall}
              disabled={simulating}
              className="rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-zinc-950 transition hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 disabled:opacity-60"
            >
              {simulating ? "Bowling..." : "+ Bowl Ball"}
            </button>
          )}

          <span className="rounded-md bg-emerald-500/10 px-2 py-1 font-mono text-[11px] font-semibold uppercase text-[#007a5e] dark:text-emerald-400">
            Innings {match.currentInnings}
          </span>
        </div>
      </div>

      {match.innings1Score && (
        <div className="mt-2 font-mono text-sm tabular-nums text-zinc-600 dark:text-zinc-400">
          1st Inn: <span className="font-semibold">{match.innings1Score}</span>
        </div>
      )}

      <div className="mt-2 flex items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-2.5">
          <span className="text-xl font-extrabold tracking-tight">
            {match.battingTeam}
          </span>
          <span className="font-mono text-3xl font-bold tracking-tight tabular-nums">
            {match.totalRuns}/{match.wickets}
          </span>
          <span className="font-mono text-sm tabular-nums text-zinc-600 dark:text-zinc-400">
            ({match.overs} ov)
          </span>
        </div>

        <div className="text-right font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
          <div>
            CRR:{" "}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {match.runRate.toFixed(2)}
            </span>
          </div>
          {match.requiredRunRate !== null && (
            <div>
              RRR:{" "}
              <span className="font-semibold text-[#007a5e] dark:text-emerald-400">
                {match.requiredRunRate.toFixed(2)}
              </span>
            </div>
          )}
        </div>
      </div>

      {statusSummary && (
        <p className="mt-2.5 text-xs font-medium text-[#007a5e] dark:text-emerald-400">
          {statusSummary}
        </p>
      )}

      <RecentBallsStrip balls={recentBalls} />
    </section>
  );
}
