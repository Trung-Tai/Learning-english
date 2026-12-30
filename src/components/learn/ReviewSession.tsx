"use client";

import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { ReviewRound, ReviewWord } from "@/core/interfaces/lesson";
import type { TrackId } from "@/core/interfaces/types";
import { apiFetch } from "@/lib/apiFetch";
import { setStudyPlace } from "@/lib/studyFocus";
import { WordRecall } from "./WordRecall";

/** Một lượt ôn: gõ lại từng từ đã thuộc, từ nào sai thì gặp lại ở cuối lượt. */
export function ReviewSession({ track }: { track: TrackId }) {
  const [round, setRound] = useState<ReviewRound | null>(null);
  const [failed, setFailed] = useState(false);
  const [queue, setQueue] = useState<ReviewWord[]>([]);
  const [position, setPosition] = useState(0);
  const [missedIds, setMissedIds] = useState<string[]>([]);

  const load = useCallback(async () => {
    setRound(null);
    setFailed(false);
    try {
      const res = await apiFetch(`/api/v1/review?track=${track}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { data } = (await res.json()) as { data: ReviewRound };
      setQueue(data.words);
      setPosition(0);
      setMissedIds([]);
      setRound(data);
    } catch {
      setFailed(true);
    }
  }, [track]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setStudyPlace("Ôn từ đã thuộc", null);
    return () => setStudyPlace(null, null);
  }, []);

  const current = queue[position];

  const handleAnswer = (word: ReviewWord, isCorrect: boolean, typed: string) => {
    const isFirstTry = position < (round?.words.length ?? 0);
    if (!isCorrect) {
      setQueue((prev) => [...prev, word]);
      setMissedIds((prev) => (prev.includes(word.card.id) ? prev : [...prev, word.card.id]));
    }
    // Chỉ ghi lần gõ đầu, để từ gõ sai được ưu tiên ở lượt ôn sau.
    if (isFirstTry) {
      apiFetch("/api/v1/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitId: word.unitId,
          section: "recall",
          questionId: word.card.id,
          isCorrect,
          selectedAnswer: typed,
        }),
        keepalive: true,
      }).catch(() => {});
    }
  };

  const missed = round?.words.filter((w) => missedIds.includes(w.card.id)) ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-ink">
          <ArrowLeft className="h-4 w-4" />
          Về lộ trình
        </Link>
        <h1 className="mt-4 text-3xl leading-tight font-extrabold text-ink">Ôn từ đã thuộc</h1>
      </header>

      {failed ? (
        <section role="alert" className="card p-8 text-center">
          <p className="font-semibold text-rose-700">Chưa tải được từ để ôn. Hãy kiểm tra mạng rồi thử lại.</p>
          <button type="button" onClick={() => void load()} className="btn btn-primary mt-5">
            Thử lại
          </button>
        </section>
      ) : !round ? (
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin" />
          Đang chọn từ để ôn...
        </p>
      ) : round.total === 0 ? (
        <section className="card p-8 text-center">
          <h2 className="text-xl font-extrabold text-ink">Chưa có từ nào để ôn</h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Khi học từ mới, bấm “Mình thuộc từ này” và gõ đúng từ đó. Từ đã thuộc sẽ có ở đây để ôn lại.
          </p>
          <Link href="/" className="btn btn-primary mt-5">
            Đi học từ mới
          </Link>
        </section>
      ) : current ? (
        <>
          <div>
            <div className="flex justify-between text-xs font-bold text-slate-600 tabular-nums">
              <span>
                Từ {position + 1}/{queue.length}
              </span>
              {position >= round.words.length && <span>Gõ lại từ đã sai</span>}
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-ink transition-all"
                style={{ width: `${(position / queue.length) * 100}%` }}
              />
            </div>
          </div>

          <section data-study-area className="card p-5 sm:p-7">
            <WordRecall
              key={position}
              card={current.card}
              onAnswer={(isCorrect, typed) => handleAnswer(current, isCorrect, typed)}
              actions={(result) =>
                result && (
                  <button type="button" autoFocus onClick={() => setPosition((p) => p + 1)} className="btn btn-primary">
                    {position + 1 === queue.length ? "Xem kết quả" : "Từ tiếp theo"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )
              }
            />
          </section>
        </>
      ) : (
        <section className="card p-8 text-center">
          <h2 className="text-2xl font-extrabold text-ink">
            Gõ đúng ngay {round.words.length - missed.length}/{round.words.length} từ
          </h2>
          {missed.length > 0 ? (
            <>
              <p className="mt-1.5 text-sm text-slate-600">Mấy từ này còn hay quên, lượt sau sẽ gặp lại trước:</p>
              <ul className="mx-auto mt-4 max-w-md space-y-2 text-left">
                {missed.map(({ card }) => (
                  <li key={card.id} className="rounded-xl bg-slate-50 px-4 py-2.5 text-sm">
                    <strong className="text-ink">{card.word}</strong>
                    <span className="text-slate-600">: {card.meaningVi}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-1.5 text-sm text-slate-600">Bạn nhớ hết các từ của lượt này.</p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/" className="btn btn-primary">
              Về lộ trình
            </Link>
            <button type="button" onClick={() => void load()} className="btn btn-ghost">
              Ôn lượt nữa
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
