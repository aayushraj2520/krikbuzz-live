"use client";

import Link from "next/link";
import { FiArrowRight, FiRadio } from "react-icons/fi";
import type { MatchData } from "@/types/match";

interface MatchListCardProps {
  match: MatchData;
}

export function MatchListCard({ match }: MatchListCardProps) {
  const statusLine = match.resultText || match.tossText || "Live in progress";

  return (
    <Link
      href="/"
      className="group block rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-[#009270] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] dark:border-zinc-800 dark:bg-[#16161a]"
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-zinc-600 dark:text-zinc-400">
          {match.title}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-red-600/15 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-red-600 dark:text-red-400">
          <FiRadio className="h-3 w-3 animate-pulse" aria-hidden="true" />
          {match.status}
        </span>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-baseline gap-2.5">
            <span className="text-base font-extrabold">{match.battingTeam}</span>
            <span className="font-mono text-xl font-bold tabular-nums">
              {match.totalRuns}/{match.wickets}
            </span>
            <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
              ({match.overs} ov)
            </span>
          </div>
          {match.innings1Score && (
            <div className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
              1st Inn: {match.innings1Score}
            </div>
          )}
        </div>

        <span className="flex items-center gap-1 text-xs font-bold text-[#007a5e] transition group-hover:translate-x-0.5 dark:text-emerald-400">
          Match Centre <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>

      <div className="mt-2.5 border-t border-zinc-100 pt-2 text-xs font-medium text-[#007a5e] dark:border-zinc-800 dark:text-emerald-400">
        {statusLine}
      </div>
    </Link>
  );
}
