"use client";

import { useCallback, useEffect, useState } from "react";
import { FiRefreshCw } from "react-icons/fi";
import { Navbar } from "@/components/layout/Navbar";
import { MatchListCard } from "@/components/match/MatchListCard";
import { useAuthSession } from "@/hooks/useAuthSession";
import type { MatchData } from "@/types/match";

export default function MatchesPage() {
  // 1. Hooks
  const [matches, setMatches] = useState<MatchData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, handleAuthChange } = useAuthSession();

  // 2. Handlers
  const loadMatches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/matches");
      if (!res.ok) {
        throw new Error(`Unable to fetch matches (${res.status})`);
      }
      const data = await res.json();
      if (Array.isArray(data.matches)) {
        setMatches(data.matches);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load matches list.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // 3. Effects
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      try {
        const res = await fetch("/api/matches");
        if (!res.ok) {
          throw new Error(`Unable to fetch matches (${res.status})`);
        }
        const data = await res.json();
        if (!cancelled && Array.isArray(data.matches)) {
          setMatches(data.matches);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load matches list.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  // 4. Render
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-[#0F0F0F] dark:text-zinc-100">
      <Navbar user={user} onAuthChange={handleAuthChange} />

      <main className="mx-auto max-w-3xl space-y-4 px-3 py-5 sm:px-4">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold">Live &amp; Recent Matches</h1>
          <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
            {matches.length} match{matches.length === 1 ? "" : "es"}
          </span>
        </div>

        {loading ? (
          <div
            aria-label="Loading matches"
            className="h-32 animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800"
          />
        ) : error ? (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-xs"
          >
            <span className="text-red-600 dark:text-red-400">{error}</span>
            <button
              type="button"
              onClick={() => void loadMatches()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#009270] px-3 py-1.5 font-bold text-white hover:bg-[#007a5e]"
            >
              <FiRefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : matches.length === 0 ? (
          <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-[#16161a] dark:text-zinc-400">
            No matches available right now.
          </div>
        ) : (
          <div className="grid gap-3">
            {matches.map((match) => (
              <MatchListCard key={match.id} match={match} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
