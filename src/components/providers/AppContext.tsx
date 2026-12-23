"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { SafeUserDto } from "@/core/interfaces/types";

interface AppContextValue {
  user: SafeUserDto | null;
  authLoading: boolean;
  visitorId: string;
  sessionSeconds: number;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  speakEnglish: (text: string, rate?: number) => void;
  setActiveStudyContext: (ctx: { track?: string | null; unitId?: string | null }) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function getOrCreateVisitorId(): string {
  if (typeof window === "undefined") return "server-ssr";
  const key = "engpath_visitor_id";
  let existing = window.localStorage.getItem(key);
  if (!existing) {
    existing =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `vis-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(key, existing);
  }
  return existing;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SafeUserDto | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [visitorId, setVisitorId] = useState("vis-init");
  const [sessionSeconds, setSessionSeconds] = useState(0);

  const studyContextRef = useRef<{ track?: string | null; unitId?: string | null }>({});
  const sessionIdRef = useRef<string | undefined>(undefined);

  const refreshUser = useCallback(async () => {
    try {
      let res = await fetch("/api/v1/auth/me", { credentials: "include" });
      if (res.status === 401) {
        const refRes = await fetch("/api/v1/auth/refresh", {
          method: "POST",
          credentials: "include",
        });
        if (refRes.ok) {
          res = await fetch("/api/v1/auth/me", { credentials: "include" });
        }
      }
      if (res.ok) {
        const json = (await res.json()) as { data?: { user?: SafeUserDto } };
        setUser(json.data?.user ?? null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/v1/auth/logout", { method: "POST", credentials: "include" });
    setUser(null);
  }, []);

  const speakEnglish = useCallback((text: string, rate = 0.95) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.startsWith("en-US") && v.name.includes("Natural")) ??
      voices.find((v) => v.lang.startsWith("en-US")) ??
      voices.find((v) => v.lang.startsWith("en"));
    if (preferred) utterance.voice = preferred;
    window.speechSynthesis.speak(utterance);
  }, []);

  const setActiveStudyContext = useCallback((ctx: { track?: string | null; unitId?: string | null }) => {
    studyContextRef.current = ctx;
  }, []);

  useEffect(() => {
    const id = getOrCreateVisitorId();
    setVisitorId(id);
    void refreshUser();
  }, [refreshUser]);

  // Live active study timer + 15s backend heartbeat
  useEffect(() => {
    if (!visitorId || visitorId === "vis-init") return;

    const tickInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setSessionSeconds((prev) => prev + 1);
      }
    }, 1000);

    const sendHeartbeat = async (incrementSeconds: number) => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/v1/analytics/session/heartbeat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            sessionId: sessionIdRef.current,
            visitorId,
            track: studyContextRef.current.track ?? null,
            unitId: studyContextRef.current.unitId ?? null,
            incrementSeconds,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { data?: { sessionId?: string } };
          if (json.data?.sessionId) {
            sessionIdRef.current = json.data.sessionId;
          }
        }
      } catch {
        // Ignore network errors if DB isn't running yet
      }
    };

    void sendHeartbeat(0);
    const heartbeatInterval = window.setInterval(() => {
      void sendHeartbeat(15);
    }, 15000);

    return () => {
      window.clearInterval(tickInterval);
      window.clearInterval(heartbeatInterval);
    };
  }, [visitorId]);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        visitorId,
        sessionSeconds,
        refreshUser,
        logout,
        speakEnglish,
        setActiveStudyContext,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
