"use client";

import { FiBell, FiBellOff } from "react-icons/fi";
import type { BallData, MatchData } from "@/types/match";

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

function getBallChipStyle(ball: BallData) {
  if (ball.isWicket) return "bg-red-600 text-white";
  if (ball.runs === 6) return "bg-[#009270] text-white";
  if (ball.runs === 4) return "bg-emerald-600 text-white";
  if (ball.isExtra) return "bg-amber-500 text-black";
  if (ball.runs === 0)
    return "bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400";
  return "bg-zinc-300 text-zinc-900 dark:bg-zinc-700 dark:text-zinc-100";
}

function getBallLabel(ball: BallData) {
  if (ball.isWicket) return "W";
  if (ball.isExtra) return ball.extraType || "EX";
  return String(ball.runs);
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
  const lastSix = recentBalls.slice(0, 6).reverse();

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-[#131316]">
      <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
          {match.title}
        </span>
        <div className="flex items-center gap-2">
          {alertsSupported && onToggleAlerts && (
            <button
              type="button"
              onClick={onToggleAlerts}
              aria-label={
                alertsEnabled ? "Disable wicket alerts" : "Enable wicket alerts"
              }
              title={
                alertsEnabled ? "Wicket alerts ON" : "Enable wicket alerts"
              }
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold transition ${
                alertsEnabled
                  ? "bg-red-600/15 text-red-500"
                  : "bg-zinc-100 text-zinc-500 hover:text-zinc-800 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              {alertsEnabled ? (
                <FiBell className="h-3 w-3" />
              ) : (
                <FiBellOff className="h-3 w-3" />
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
              className="rounded bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-black hover:bg-amber-300 disabled:opacity-60"
            >
              {simulating ? "Bowling..." : "+ Bowl Ball"}
            </button>
          )}

          <span className="rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-[#009270]">
            Innings {match.currentInnings}
          </span>
        </div>
      </div>

      {match.innings1Score && (
        <div className="mt-2 font-mono text-sm text-zinc-500 dark:text-zinc-400">
          1st Inn: <span className="font-semibold">{match.innings1Score}</span>
        </div>
      )}

      <div className="mt-2 flex items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-2.5">
          <span className="text-xl font-extrabold tracking-tight">
            {match.battingTeam}
          </span>
          <span className="font-mono text-3xl font-bold tracking-tight">
            {match.totalRuns}/{match.wickets}
          </span>
          <span className="font-mono text-sm text-zinc-500 dark:text-zinc-400">
            ({match.overs} ov)
          </span>
        </div>

        <div className="text-right font-mono text-xs text-zinc-500 dark:text-zinc-400">
          <div>
            CRR:{" "}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {match.runRate.toFixed(2)}
            </span>
          </div>
          {match.requiredRunRate !== null && (
            <div>
              RRR:{" "}
              <span className="font-semibold text-[#009270]">
                {match.requiredRunRate.toFixed(2)}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-2.5 text-xs font-medium text-[#009270] dark:text-emerald-400">
        {match.resultText
          ? match.resultText
          : match.targetRuns !== null && match.runsNeeded !== null
            ? `${match.battingTeam} need ${match.runsNeeded} run${match.runsNeeded === 1 ? "" : "s"} in ${match.ballsRemaining} ball${match.ballsRemaining === 1 ? "" : "s"} (Target ${match.targetRuns})`
            : match.tossText}
      </div>

      {lastSix.length > 0 && (
        <div className="mt-3 flex items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Recent
          </span>
          <div className="flex items-center gap-1.5">
            {lastSix.map((b) => (
              <span
                key={b.id}
                className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs font-bold ${getBallChipStyle(b)}`}
              >
                {getBallLabel(b)}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
