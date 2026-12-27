"use client";

import { useState } from "react";
import { AskAiPanel } from "@/components/ai/AskAiPanel";
import { ChatPanel } from "@/components/engagement/ChatPanel";
import { PredictPanel } from "@/components/engagement/PredictPanel";
import { Navbar } from "@/components/layout/Navbar";
import { OfflineBanner } from "@/components/layout/OfflineBanner";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useMatchData } from "@/hooks/useMatchData";
import { useMatchSocket } from "@/hooks/useMatchSocket";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useServiceWorker } from "@/hooks/useServiceWorker";
import { useWicketNotifications } from "@/hooks/useWicketNotifications";
import { CommentaryFeed } from "./CommentaryFeed";
import { MatchTabNav, type MatchTabKey } from "./MatchTabNav";
import { ScoreboardCard } from "./ScoreboardCard";
import { ScoreboardErrorState } from "./ScoreboardErrorState";

interface MatchCenterProps {
  matchId?: string;
}

export function MatchCenter({ matchId = "demo" }: MatchCenterProps) {
  // 1. Hooks
  const [activeTab, setActiveTab] = useState<MatchTabKey>("commentary");
  const [simulating, setSimulating] = useState(false);

  const isOffline = useOnlineStatus();
  useServiceWorker();

  const { user, token, handleAuthChange } = useAuthSession();
  const { alertsSupported, alertsEnabled, toggleAlerts, notifyWicket } =
    useWicketNotifications();

  const {
    match,
    balls,
    initialLastSeq,
    summary,
    chatMessages,
    loading,
    error,
    predictionTick,
    retry,
    handleBall,
    handleCommentary,
    handleChat,
    handleSummary,
    handleLeaderboardUpdate,
  } = useMatchData({
    matchId,
    onWicket: notifyWicket,
  });

  const { status: wsStatus } = useMatchSocket({
    matchId,
    initialLastSeq,
    onBall: handleBall,
    onCommentary: handleCommentary,
    onChat: handleChat,
    onSummary: handleSummary,
    onLeaderboard: handleLeaderboardUpdate,
  });

  // 2. Derived state
  const isAdmin = user?.role === "admin";
  const effectiveStatus = isOffline ? "reconnecting" : wsStatus;

  // 3. Handlers
  const handleSimulateBall = async () => {
    if (!token || simulating) return;
    setSimulating(true);
    try {
      await fetch(`/api/matches/${matchId}/simulate`, {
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

  // 4. Render
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-[#0F0F0F] dark:text-zinc-100">
      <Navbar
        wsStatus={effectiveStatus}
        user={user}
        onAuthChange={handleAuthChange}
      />

      <main className="mx-auto max-w-3xl space-y-4 px-3 py-4 sm:px-4">
        {isOffline && <OfflineBanner />}

        {error && !match ? (
          <ScoreboardErrorState message={error} onRetry={retry} />
        ) : match ? (
          <ScoreboardCard
            match={match}
            recentBalls={balls}
            isAdmin={isAdmin}
            onSimulateBall={handleSimulateBall}
            simulating={simulating}
            alertsSupported={alertsSupported}
            alertsEnabled={alertsEnabled}
            onToggleAlerts={toggleAlerts}
          />
        ) : (
          <div
            aria-label="Loading scoreboard"
            className="h-36 animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800"
          />
        )}

        <MatchTabNav activeTab={activeTab} onChange={setActiveTab} />

        <div
          id={`panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
        >
          {activeTab === "commentary" && (
            <CommentaryFeed
              balls={balls}
              summary={summary}
              loading={loading}
            />
          )}
          {activeTab === "predict" && (
            <PredictPanel
              matchId={matchId}
              match={match}
              balls={balls}
              token={token}
              predictionTick={predictionTick}
            />
          )}
          {activeTab === "chat" && (
            <ChatPanel
              matchId={matchId}
              messages={chatMessages}
              token={token}
            />
          )}
          {activeTab === "ask" && <AskAiPanel matchId={matchId} />}
        </div>
      </main>
    </div>
  );
}
