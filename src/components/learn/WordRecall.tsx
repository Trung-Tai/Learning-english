"use client";

import { CheckCircle2, Lightbulb, XCircle } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { VocabCard } from "@/core/interfaces/lesson";
import { isSameWord, maskWord, splitAtWord } from "@/lib/wordRecall";
import { useApp } from "../providers/AppContext";

/** Che từ đi và bắt người học tự gõ ra, từ nghĩa tiếng Việt và câu ví dụ có chỗ trống (nếu có). */
export function WordRecall({
  card,
  onAnswer,
  actions,
}: {
  card: VocabCard;
  onAnswer: (isCorrect: boolean, typed: string) => void;
  /** Các nút hiện dưới ô nhập; `result` là null khi chưa kiểm tra. */
  actions: (result: "right" | "wrong" | null, retry: () => void) => ReactNode;
}) {
  const { speakEnglish } = useApp();
  const [typed, setTyped] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState<"right" | "wrong" | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const gap = splitAtWord(card.exampleEn, card.word);

  useEffect(() => {
    if (result === null) inputRef.current?.focus({ preventScroll: true });
  }, [result]);

  const retry = () => {
    setTyped("");
    setResult(null);
  };

  return (
    <div>
      <p className="text-xs font-bold text-slate-500">{gap ? "Điền từ vào chỗ trống" : "Gõ từ tiếng Anh có nghĩa là"}</p>
      <p className="mt-1 text-xl leading-snug font-extrabold text-brand-700">
        {card.meaningVi} <span className="chip chip-muted align-middle">{card.pos}</span>
      </p>

      {gap && (
        <div className="mt-3 rounded-2xl bg-slate-50 p-3.5">
          <p className="font-semibold text-ink">
            {gap.map((part, i) => (
              <span key={i}>
                {i > 0 &&
                  (result ? (
                    <strong className="rounded bg-sun-200 px-1">{card.word}</strong>
                  ) : (
                    <span aria-label="chỗ trống">______</span>
                  ))}
                {part}
              </span>
            ))}
          </p>
          <p className="mt-1 text-sm text-slate-600">{card.exampleVi}</p>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (result || !typed.trim()) return;
          const isCorrect = isSameWord(typed, card.word);
          setResult(isCorrect ? "right" : "wrong");
          speakEnglish(card.word);
          onAnswer(isCorrect, typed.trim());
        }}
        className="mt-4 flex gap-2"
      >
        <input
          ref={inputRef}
          type="text"
          lang="en"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          readOnly={result !== null}
          maxLength={60}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Từ tiếng Anh"
          placeholder="Gõ từ tiếng Anh..."
          className="input min-w-0 flex-1 text-base"
        />
        {result === null && (
          <button type="submit" disabled={!typed.trim()} className="btn btn-primary shrink-0">
            Kiểm tra
          </button>
        )}
      </form>

      {result === null && (
        <button
          type="button"
          onClick={() => {
            setShowHint(true);
            inputRef.current?.focus();
          }}
          disabled={showHint}
          className="mt-2 flex cursor-pointer items-center gap-1.5 py-1 text-xs font-bold text-slate-600 hover:text-ink disabled:cursor-default"
        >
          <Lightbulb className="h-3.5 w-3.5" />
          {showHint ? (
            <span className="font-mono text-sm tracking-widest text-ink">{maskWord(card.word)}</span>
          ) : (
            "Gợi ý chữ cái đầu"
          )}
        </button>
      )}

      <div role="status">
        {result === "right" && (
          <p className="mt-3 flex items-center gap-2 font-bold text-emerald-700">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            Đúng rồi!
          </p>
        )}
        {result === "wrong" && (
          <p className="mt-3 flex items-start gap-2 font-bold text-rose-700">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>
              Chưa đúng. Từ này là <span className="rounded bg-sun-200 px-1.5 py-0.5 text-ink">{card.word}</span>{" "}
              <span className="ipa font-normal whitespace-nowrap">{card.ipa}</span>
            </span>
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">{actions(result, retry)}</div>
    </div>
  );
}
