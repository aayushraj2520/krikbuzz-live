"use client";

import type { BallData } from "@/types/match";

interface BallOutcomeBadgeProps {
  ball: BallData;
}

function getBadgeStyle(ball: BallData): string {
  if (ball.isWicket) return "bg-red-600 text-white";
  if (ball.runs === 6) return "bg-[#009270] text-white";
  if (ball.runs === 4) return "bg-emerald-600 text-white";
  if (ball.isExtra) return "bg-amber-400 text-zinc-950";
  if (ball.runs === 0) {
    return "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";
  }
  return "bg-zinc-300 text-zinc-900 dark:bg-zinc-700 dark:text-zinc-100";
}

function getBadgeLabel(ball: BallData): string {
  if (ball.isWicket) return "W";
  if (ball.isExtra) return ball.extraType || "EX";
  return String(ball.runs);
}

function getAccessibleLabel(ball: BallData): string {
  if (ball.isWicket) return `Wicket (${ball.wicketType || "out"})`;
  if (ball.isExtra) return `${ball.extraType || "Extra"} ${ball.runs} runs`;
  return `${ball.runs} run${ball.runs === 1 ? "" : "s"}`;
}

export function BallOutcomeBadge({ ball }: BallOutcomeBadgeProps) {
  return (
    <span
      aria-label={getAccessibleLabel(ball)}
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold tabular-nums ${getBadgeStyle(ball)}`}
    >
      {getBadgeLabel(ball)}
    </span>
  );
}
