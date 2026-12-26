"use client";

import { useCallback, useEffect, useState } from "react";
import type { AuthUser } from "@/types/match";

const TOKEN_STORAGE_KEY = "krikbuzz_token";

export function useAuthSession() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!saved) return;

    let cancelled = false;
    fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${saved}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.user) {
          setUser(data.user);
          setToken(saved);
        } else {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
        }
      })
      .catch(() => {
        // Keep current session untouched while offline
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleAuthChange = useCallback(
    (nextUser: AuthUser | null, nextToken: string | null) => {
      if (nextToken) {
        localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      } else {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
      setUser(nextUser);
      setToken(nextToken);
    },
    [],
  );

  return { user, token, handleAuthChange };
}
