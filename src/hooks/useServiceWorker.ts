"use client";

import { useEffect } from "react";

/**
 * Register the offline-capable scorecard Service Worker once on mount.
 */
export function useServiceWorker() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((err) => {
      console.error("Service Worker registration failed:", err);
    });
  }, []);
}
