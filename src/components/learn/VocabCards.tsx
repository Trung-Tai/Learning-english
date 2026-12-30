"use client";

import { Check, Volume2 } from "lucide-react";
import { useState } from "react";
import type { VocabCard } from "@/core/interfaces/lesson";
import { useApp } from "../providers/AppContext";
import { WordRecall } from "./WordRecall";

export function VocabCards({
  cards,
  masteredIds,
  canMark,
  onToggle,
  onRecall,
}: {
  cards: VocabCard[];
  masteredIds: string[];
  /** false khi chưa nạp xong các từ đã thuộc. */
  canMark: boolean;
  onToggle: (id: string) => void;
  onRecall: (id: string, isCorrect: boolean, typed: string) => void;
}) {
  const { speakEnglish } = useApp();
  // Từ đang được che đi để người học tự gõ lại.
  const [recallId, setRecallId] = useState<string | null>(null);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {cards.map((card) => {
        const isDone = masteredIds.includes(card.id);
        if (recallId === card.id) {
          return (
            <article key={card.id} data-study-item="Từ đang tự kiểm tra" className="card border-ink p-5">
              <WordRecall
                card={card}
                onAnswer={(isCorrect, typed) => {
                  onRecall(card.id, isCorrect, typed);
                  if (!isCorrect) return;
                  onToggle(card.id);
                  setRecallId(null);
                }}
                actions={(result, retry) => (
                  <>
                    {result === "wrong" && (
                      <button type="button" autoFocus onClick={retry} className="btn btn-primary btn-sm">
                        Gõ lại
                      </button>
                    )}
                    <button type="button" onClick={() => setRecallId(null)} className="btn btn-ghost btn-sm">
                      Xem lại từ
                    </button>
                  </>
                )}
              />
            </article>
          );
        }
        return (
          <article
            key={card.id}
            data-study-item={card.word}
            className={`card flex flex-col p-5 transition ${
              isDone ? "border-emerald-300 bg-emerald-50/60" : ""
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h3 className="text-2xl font-extrabold tracking-tight text-ink">{card.word}</h3>
                  <span className="ipa">{card.ipa}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="chip chip-muted">{card.pos}</span>
                  <span className="chip chip-sun">{card.level}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => speakEnglish(card.word)}
                aria-label={`Nghe phát âm từ ${card.word}`}
                title="Nghe phát âm"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand-600 text-white transition hover:bg-brand-700"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-base font-bold text-brand-700">{card.meaningVi}</p>

            {(card.pastForm || card.pastParticiple) && (
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-slate-600">
                {card.pastForm && (
                  <span>
                    Quá khứ (V2): <span className="hl text-ink">{card.pastForm}</span>
                  </span>
                )}
                {card.pastParticiple && (
                  <span>
                    Phân từ 2 (V3): <span className="hl text-ink">{card.pastParticiple}</span>
                  </span>
                )}
              </div>
            )}

            {card.wordFamily && card.wordFamily.length > 0 && (
              <p className="mt-2 text-xs text-slate-600">
                <span className="font-bold text-slate-700">Họ từ:</span> {card.wordFamily.join(" · ")}
              </p>
            )}

            {card.collocations && card.collocations.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {card.collocations.map((col) => (
                  <span
                    key={col}
                    className="rounded-full border border-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                  >
                    {col}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-4 rounded-2xl bg-slate-50 p-3.5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-ink">{card.exampleEn}</p>
                <button
                  type="button"
                  onClick={() => speakEnglish(card.exampleEn)}
                  aria-label="Nghe câu ví dụ"
                  title="Nghe câu ví dụ"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-brand-600 shadow-card transition hover:bg-brand-50"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 text-sm text-slate-600">{card.exampleVi}</p>
            </div>

            <div className="mt-auto pt-4">
              <button
                type="button"
                onClick={() => (isDone ? onToggle(card.id) : setRecallId(card.id))}
                disabled={!canMark}
                title={isDone ? "Bấm để bỏ đánh dấu" : "Gõ đúng từ này để đánh dấu đã thuộc"}
                aria-pressed={isDone}
                className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  isDone
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "border border-slate-300 text-slate-600 hover:border-ink hover:text-ink"
                }`}
              >
                {isDone && <Check className="h-3.5 w-3.5" />}
                {isDone ? "Đã thuộc từ này" : "Mình thuộc từ này"}
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
