"use client";

import { ChevronDown, Search, Volume2 } from "lucide-react";
import { useId, useState } from "react";
import { useApp } from "../providers/AppContext";

export type LessonSection = "vocabulary" | "grammar" | "speaking" | "exam";

export interface SupportWord {
  word: string;
  ipa: string;
  partOfSpeech: string;
  meaningVi: string;
  pastForm?: string;
  /** Phần của bài mà từ này xuất hiện lần đầu. */
  section: LessonSection;
  exampleEn: string;
  exampleVi?: string;
}

const PREVIEW_COUNT = 12;

/** Các từ có trong câu của phần này nhưng không nằm trong bộ từ vựng chính của bài. */
export function SupportWords({ words, context }: { words: SupportWord[]; context: string }) {
  const { speakEnglish } = useApp();
  const listId = useId();
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");

  if (words.length === 0) return null;

  const keyword = query.trim().toLowerCase();
  const matched = keyword
    ? words.filter((w) =>
        [w.word, w.pastForm ?? "", w.meaningVi].some((text) => text.toLowerCase().includes(keyword))
      )
    : words;
  const visible = expanded || keyword ? matched : matched.slice(0, PREVIEW_COUNT);

  return (
    <section className="card p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-ink">
            Từ cần biết <span className="text-slate-500">({words.length})</span>
          </h2>
          <p className="mt-1 max-w-xl text-sm text-slate-600">
            Những từ mới xuất hiện trong {context}. Xem qua trước để hiểu câu; từ đã có ở các bài trước không lặp lại.
          </p>
        </div>
        {words.length > PREVIEW_COUNT && (
          <label className="relative w-full sm:w-60">
            <span className="sr-only">Tìm từ hoặc nghĩa</span>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm từ hoặc nghĩa"
              className="w-full rounded-full border border-slate-300 bg-white py-2 pr-4 pl-10 text-sm text-ink outline-none focus:border-brand-600"
            />
          </label>
        )}
      </div>

      <ul id={listId} className="mt-5 grid gap-x-8 md:grid-cols-2">
        {visible.map((w) => (
          <li key={w.word} className="flex items-start gap-3 border-t border-slate-200 py-3">
            <button
              type="button"
              onClick={() => speakEnglish(w.word)}
              aria-label={`Nghe phát âm từ ${w.word}`}
              title="Nghe phát âm"
              className="mt-0.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand-50 text-brand-600 transition hover:bg-brand-600 hover:text-white"
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>
            <div className="min-w-0">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-extrabold text-ink">{w.word}</span>
                <span className="ipa">{w.ipa}</span>
                <span className="text-xs text-slate-500">{w.partOfSpeech}</span>
              </p>
              <p className="text-sm font-semibold text-brand-700">{w.meaningVi}</p>
              {w.pastForm && <p className="text-xs text-slate-600">Quá khứ: {w.pastForm}</p>}
              <p className="mt-1 text-sm text-slate-700">{w.exampleEn}</p>
              {w.exampleVi && <p className="text-sm text-slate-500">{w.exampleVi}</p>}
            </div>
          </li>
        ))}
      </ul>

      {keyword && matched.length === 0 && (
        <p className="mt-2 text-sm text-slate-600">Không có từ nào khớp với “{query.trim()}”.</p>
      )}

      {!keyword && words.length > PREVIEW_COUNT && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-controls={listId}
          className="btn btn-ghost btn-sm mt-4"
        >
          <ChevronDown className={`h-4 w-4 transition ${expanded ? "rotate-180" : ""}`} />
          {expanded ? "Thu gọn" : `Xem tất cả ${words.length} từ`}
        </button>
      )}
    </section>
  );
}
