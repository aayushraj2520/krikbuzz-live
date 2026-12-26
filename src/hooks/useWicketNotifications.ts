"use client";

import { useCallback, useEffect, useState } from "react";
import type { BallData, MatchData } from "@/types/match";

const STORAGE_KEY = "krikbuzz_wicket_alerts";

export function useWicketNotifications() {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    setSupported(true);

    const saved = localStorage.getItem(STORAGE_KEY) === "true";
    if (saved && Notification.permission === "granted") {
      setEnabled(true);
    }
  }, []);

  const showNotification = useCallback(
    async (title: string, body: string, tag: string) => {
      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (Notification.permission !== "granted") return;

      try {
        // Prefer Service Worker notification (works better on mobile/PWA)
        if ("serviceWorker" in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            await reg.showNotification(title, {
              body,
              tag,
              icon: "/favicon.ico",
            });
            return;
          }
        }
        new Notification(title, { body, tag });
      } catch (err) {
        console.error("Notification error:", err);
      }
    },
    [],
  );

  const toggleAlerts = useCallback(async () => {
    if (!supported) return;

    // Turn off
    if (enabled) {
      setEnabled(false);
      localStorage.setItem(STORAGE_KEY, "false");
      return;
    }

    // Request permission if not granted yet
    let permission = Notification.permission;
    if (permission === "default") {
      permission = await Notification.requestPermission();
    }

    if (permission === "granted") {
      setEnabled(true);
      localStorage.setItem(STORAGE_KEY, "true");
      void showNotification(
        "Krikbuzz Wicket Alerts Enabled",
        "You will get an instant alert whenever a wicket falls!",
        "wicket-alerts-enabled",
      );
    }
  }, [enabled, supported, showNotification]);

  const notifyWicket = useCallback(
    (ball: BallData, match: MatchData) => {
      if (!enabled || !ball.isWicket) return;

      const title = `WICKET! ${ball.batsman} OUT (${ball.wicketType || "out"})`;
      const body = `${match.battingTeam} ${match.totalRuns}/${match.wickets} (${match.overs} ov) • Bowler: ${ball.bowler}`;
      void showNotification(title, body, `wicket-${ball.seq}`);
    },
    [enabled, showNotification],
  );

  return {
    alertsSupported: supported,
    alertsEnabled: enabled,
    toggleAlerts,
    notifyWicket,
  };
}