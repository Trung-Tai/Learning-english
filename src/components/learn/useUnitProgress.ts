"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ProgressDto, TrackId } from "@/core/interfaces/types";
import { apiFetch } from "@/lib/apiFetch";
import { useApp } from "../providers/AppContext";

/**
 * Tiến độ của một bài: nạp lần đầu, đánh dấu từ đã thuộc và lưu lên máy chủ.
 * `allVocabIds` phải là mọi từ chính của bài (không chỉ của ngày đang học),
 * vì mỗi lần lưu gửi cả danh sách từ đã thuộc.
 */
export function useUnitProgress(track: TrackId, unitId: string, allVocabIds: string[]) {
  const { user } = useApp();
  const userId = user?.id;

  const [progress, setProgress] = useState<ProgressDto | null>(null);
  const [masteredIds, setMasteredIds] = useState<string[]>([]);
  // Trước khi nạp xong thì chưa cho đánh dấu, nếu không sẽ ghi đè mất dữ liệu cũ.
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [masteredError, setMasteredError] = useState<string | null>(null);
  const masteredRef = useRef<string[]>([]);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await apiFetch(`/api/v1/progress?track=${track}`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { data?: { progress?: ProgressDto[] } };
        if (cancelled) return;
        const saved = json.data?.progress?.find((p) => p.unitId === unitId) ?? null;
        const known = new Set(allVocabIds);
        masteredRef.current = (saved?.masteredVocabIds ?? []).filter((id) => known.has(id));
        setMasteredIds(masteredRef.current);
        setProgress(saved);
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [userId, track, unitId, allVocabIds]);

  const save = useCallback(
    async (patch: Record<string, unknown>): Promise<boolean> => {
      if (!userId) return false;
      try {
        const res = await apiFetch(`/api/v1/progress/${encodeURIComponent(unitId)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ track, ...patch }),
          keepalive: true,
        });
        return res.ok;
      } catch {
        return false;
      }
    },
    [userId, track, unitId]
  );

  const toggleMastered = (id: string) => {
    const current = masteredRef.current;
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    masteredRef.current = next;
    setMasteredIds(next);

    // Lưu lần lượt để khi bấm nhanh nhiều từ, lần lưu cũ không ghi đè lần lưu mới.
    saveQueueRef.current = saveQueueRef.current.then(async () => {
      if (masteredRef.current !== next) return; // đã có lần bấm mới hơn, lần đó sẽ lưu cả danh sách
      const ok = await save({ masteredVocabIds: next });
      setMasteredError(ok ? null : "Chưa lưu được từ vừa đánh dấu. Hãy kiểm tra mạng rồi thử lại.");
    });
  };

  const logAttempt = (section: "vocab" | "grammar" | "exam" | "recall") => {
    return (questionId: string, isCorrect: boolean, selectedAnswer: string) => {
      if (!userId) return;
      apiFetch("/api/v1/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unitId, section, questionId, isCorrect, selectedAnswer }),
      }).catch(() => {});
    };
  };

  return { progress, masteredIds, status, toggleMastered, masteredError, save, logAttempt };
}
