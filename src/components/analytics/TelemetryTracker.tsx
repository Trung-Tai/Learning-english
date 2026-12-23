"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useApp } from "../providers/AppContext";

export function TelemetryTracker() {
  const pathname = usePathname();
  const { visitorId } = useApp();
  const lastLoggedRef = useRef<string>("");

  useEffect(() => {
    if (!visitorId || visitorId === "vis-init") return;
    const key = `${visitorId}:${pathname}`;
    if (lastLoggedRef.current === key) return;
    lastLoggedRef.current = key;

    fetch("/api/v1/analytics/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        visitorId,
        path: pathname || "/",
      }),
    }).catch(() => {});
  }, [pathname, visitorId]);

  return null;
}
