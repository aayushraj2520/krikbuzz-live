"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import type { BallData, MatchData } from "@/types/match";

const STORAGE_KEY = "krikbuzz_wicket_alerts";

function subscribeNoop() {
  return () => {};
}

function getNotificationSupport() {
  return typeof window !== "undefined" && "Notification" in window;
}

function getServerNotificationSupport() {
  return false;
}

function getInitialAlertsEnabled() {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  return (
    localStorage.getItem(STORAGE_KEY) === "true" &&
    Notification.permission === "granted"
  );
}

/**
 * Opt-in browser / Service Worker notifications whenever a wicket falls.
 */
export function useWicketNotifications() {
  const alertsSupported = useSyncExternalStore(
    subscribeNoop,
    getNotificationSupport,
    getServerNotificationSupport,
  );
  const [alertsEnabled, setAlertsEnabled] = useState(getInitialAlertsEnabled);

  const showNotification = useCallback(
    async (title: string, body: string, tag: string) => {
      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (Notification.permission !== "granted") return;

      try {
        if ("serviceWorker" in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            await reg.showNotification(title, {
              body,
              tag,
              icon: "/icons/icon-192.png",
              badge: "/icons/icon-192.png",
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
    if (!alertsSupported) return;

    if (alertsEnabled) {
      setAlertsEnabled(false);
      localStorage.setItem(STORAGE_KEY, "false");
      return;
    }

    let permission = Notification.permission;
    if (permission === "default") {
      permission = await Notification.requestPermission();
    }

    if (permission === "granted") {
      setAlertsEnabled(true);
      localStorage.setItem(STORAGE_KEY, "true");
      void showNotification(
        "Krikbuzz Wicket Alerts Enabled",
        "You will receive an instant alert whenever a wicket falls.",
        "wicket-alerts-enabled",
      );
    }
  }, [alertsEnabled, alertsSupported, showNotification]);

  const notifyWicket = useCallback(
    (ball: BallData, match: MatchData) => {
      if (!alertsEnabled || !ball.isWicket) return;

      const title = `WICKET! ${ball.batsman} OUT (${ball.wicketType || "out"})`;
      const body = `${match.battingTeam} ${match.totalRuns}/${match.wickets} (${match.overs} ov) • Bowler: ${ball.bowler}`;
      void showNotification(title, body, `wicket-${ball.seq}`);
    },
    [alertsEnabled, showNotification],
  );

  return {
    alertsSupported,
    alertsEnabled,
    toggleAlerts,
    notifyWicket,
  };
}
