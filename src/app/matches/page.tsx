"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FiArrowRight, FiRadio } from "react-icons/fi";
import { Navbar } from "@/components/layout/Navbar";
import type { AuthUser, MatchData } from "@/types/match";

export default function MatchesPage() {
  const [matches, setMatches] = useState<MatchData[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  useEffect(() => {
    const saved = localStorage.getItem("krikbuzz_token");
    if (saved) {
      fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${saved}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.user) setUser(d.user);
        })
        .catch(() => {});
    }

    fetch("/api/matches")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.matches)) setMatches(d.matches);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-[#0F0F0F] dark:text-zinc-100">
      <Navbar
        user={user}
        onAuthChange={(u) => setUser(u)}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />

      <main className="mx-auto max-w-3xl space-y-4 px-3 py-5 sm:px-4">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold">Live &amp; Recent Matches</h1>
          <span className="text-xs text-zinc-500">
            {matches.length} match{matches.length === 1 ? "" : "es"}
          </span>
        </div>

        {loading ? (
          <div className="h-32 animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800" />
        ) : matches.length === 0 ? (
          <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-[#131316]">
            No matches available right now.
          </div>
        ) : (
          <div className="grid gap-3">
            {matches.map((m) => (
              <Link
                key={m.id}
                href="/"
                className="group block rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-[#009270] dark:border-zinc-800 dark:bg-[#131316]"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-500 dark:text-zinc-400">
                    {m.title}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-600/15 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-red-500">
                    <FiRadio className="h-3 w-3 animate-pulse" />
                    {m.status}
                  </span>
                </div>

                <div className="mt-3 flex items-baseline justify-between">
                  <div className="space-y-1">
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-base font-extrabold">
                        {m.battingTeam}
                      </span>
                      <span className="font-mono text-xl font-bold">
                        {m.totalRuns}/{m.wickets}
                      </span>
                      <span className="font-mono text-xs text-zinc-500">
                        ({m.overs} ov)
                      </span>
                    </div>
                    {m.innings1Score && (
                      <div className="font-mono text-xs text-zinc-500">
                        1st Inn: {m.innings1Score}
                      </div>
                    )}
                  </div>

                  <span className="flex items-center gap-1 text-xs font-bold text-[#009270] group-hover:translate-x-0.5 transition">
                    Match Centre <FiArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>

                <div className="mt-2.5 border-t border-zinc-100 pt-2 text-xs font-medium text-[#009270] dark:border-zinc-800 dark:text-emerald-400">
                  {m.resultText || m.tossText || "Live in progress"}
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
