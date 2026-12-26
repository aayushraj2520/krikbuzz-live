"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FiWifiOff } from "react-icons/fi";
import { AskAiPanel } from "@/components/ai/AskAiPanel";
import { ChatPanel } from "@/components/engagement/ChatPanel";
import { PredictPanel } from "@/components/engagement/PredictPanel";
import { Navbar } from "@/components/layout/Navbar";
import { CommentaryFeed } from "@/components/match/CommentaryFeed";
import { ScoreboardCard } from "@/components/match/ScoreboardCard";
import { useMatchSocket } from "@/hooks/useMatchSocket";
import { useWicketNotifications } from "@/hooks/useWicketNotifications";
import type {
  AuthUser,
  BallData,
  ChatMessageData,
  MatchData,
} from "@/types/match";

type TabKey = "commentary" | "predict" | "chat" | "ask";

const OFFLINE_CACHE_KEY = "krikbuzz_offline_scorecard_v1";

export default function HomePage() {
  const [match, setMatch] = useState<MatchData | null>(null);
  const [balls, setBalls] = useState<BallData[]>([]);
  const [initialLastSeq, setInitialLastSeq] = useState<number | null>(null);
  const [summary, setSummary] = useState<{
    innings: number;
    text: string;
  } | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessageData[]>([]);
  const [activeTab, setActiveTab] = useState<TabKey>("commentary");

  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  const matchStartSeqRef = useRef<number | null>(null);

  const { alertsSupported, alertsEnabled, toggleAlerts, notifyWicket } =
    useWicketNotifications();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  // Register PWA Service Worker & track browser online/offline state
  useEffect(() => {
    setIsOffline(!navigator.onLine);

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.error("SW registration failed:", err);
      });
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Persist latest scorecard snapshot for instant offline viewing
  useEffect(() => {
    if (!match) return;
    try {
      localStorage.setItem(
        OFFLINE_CACHE_KEY,
        JSON.stringify({
          match,
          balls: balls.slice(0, 20),
          savedAt: Date.now(),
        }),
      );
    } catch {
      // ignore storage quota errors
    }
  }, [match, balls]);

  // Restore saved auth session
  useEffect(() => {
    const saved = localStorage.getItem("krikbuzz_token");
    if (!saved) return;
    fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${saved}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          setToken(saved);
        }
      })
      .catch(() => {});
  }, []);

  // Load initial match snapshot, balls, and recent chat (with offline cache fallback)
  useEffect(() => {
    async function loadInitial() {
      try {
        const [mRes, bRes, cRes] = await Promise.all([
          fetch("/api/matches/demo"),
          fetch("/api/matches/demo/balls"),
          fetch("/api/matches/demo/chat"),
        ]);
        const [mData, bData, cData] = await Promise.all([
          mRes.json(),
          bRes.json(),
          cRes.json(),
        ]);

        if (mData.match) {
          setMatch(mData.match);
          setInitialLastSeq(mData.match.lastSeq);
          matchStartSeqRef.current = mData.match.matchStartSeq;
        }
        if (Array.isArray(bData.balls)) {
          setBalls([...bData.balls].reverse().slice(0, 40));
        }
        if (Array.isArray(cData.messages)) {
          setChatMessages(cData.messages);
        }
      } catch {
        // Offline fallback: hydrate scorecard from localStorage
        const cached = localStorage.getItem(OFFLINE_CACHE_KEY);
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            if (parsed.match) setMatch(parsed.match);
            if (Array.isArray(parsed.balls)) setBalls(parsed.balls);
          } catch {
            // ignore corrupted cache
          }
        }
      }
    }
    loadInitial();
  }, []);

  const handleBall = useCallback(
    (newBall: BallData, updatedMatch: MatchData) => {
      const isNewMatch =
        matchStartSeqRef.current !== null &&
        updatedMatch.matchStartSeq !== matchStartSeqRef.current;

      matchStartSeqRef.current = updatedMatch.matchStartSeq;
      setMatch(updatedMatch);

      if (newBall.isWicket) {
        notifyWicket(newBall, updatedMatch);
      }

      if (isNewMatch) {
        setSummary(null);
        setBalls([newBall]);
        return;
      }

      setBalls((prev) => {
        if (prev.some((b) => b.seq === newBall.seq)) return prev;
        return [newBall, ...prev].slice(0, 40);
      });
    },
    [notifyWicket],
  );

  const handleCommentary = useCallback(
    (_ballId: string, seq: number, commentary: string) => {
      setBalls((prev) =>
        prev.map((b) => (b.seq === seq ? { ...b, commentary } : b)),
      );
    },
    [],
  );

  const handleChat = useCallback((msg: ChatMessageData) => {
    setChatMessages((prev) =>
      prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
    );
  }, []);

  const handleSummary = useCallback((innings: number, text: string) => {
    setSummary({ innings, text });
  }, []);

  const handleSimulateBall = async () => {
    if (!token || simulating) return;
    setSimulating(true);
    try {
      await fetch("/api/matches/demo/simulate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
    } finally {
      setSimulating(false);
    }
  };

  const { status: wsStatus } = useMatchSocket({
    matchId: "demo",
    initialLastSeq,
    onBall: handleBall,
    onCommentary: handleCommentary,
    onChat: handleChat,
    onSummary: handleSummary,
  });

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-[#0F0F0F] dark:text-zinc-100">
      <Navbar
        wsStatus={isOffline ? "reconnecting" : wsStatus}
        user={user}
        onAuthChange={(u, t) => {
          setUser(u);
          setToken(t);
        }}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />

      <main className="mx-auto max-w-3xl space-y-4 px-3 py-4 sm:px-4">
        {isOffline && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <FiWifiOff className="h-4 w-4 shrink-0" />
            <span>
              You are offline — showing last cached scorecard. Live updates will
              resume automatically when reconnected.
            </span>
          </div>
        )}

        {match ? (
          <ScoreboardCard
            match={match}
            recentBalls={balls}
            isAdmin={user?.role === "admin"}
            onSimulateBall={handleSimulateBall}
            simulating={simulating}
            alertsSupported={alertsSupported}
            alertsEnabled={alertsEnabled}
            onToggleAlerts={toggleAlerts}
          />
        ) : (
          <div className="h-36 animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800" />
        )}

        <nav className="grid grid-cols-4 gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-[#131316]">
          {(
            [
              ["commentary", "Live"],
              ["predict", "Predict"],
              ["chat", "Chat"],
              ["ask", "Ask AI"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                activeTab === key
                  ? "bg-[#009270] text-white shadow-sm"
                  : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {activeTab === "commentary" && (
          <CommentaryFeed balls={balls} summary={summary} />
        )}
        {activeTab === "predict" && (
          <PredictPanel match={match} token={token} />
        )}
        {activeTab === "chat" && (
          <ChatPanel messages={chatMessages} token={token} />
        )}
        {activeTab === "ask" && <AskAiPanel />}
      </main>
    </div>
  );
}
