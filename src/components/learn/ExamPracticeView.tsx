"use client";

import { BookOpenCheck, Highlighter } from "lucide-react";
import { useState } from "react";
import type { ClozeSection, ExamPracticeData } from "@/core/interfaces/lesson";
import { AskTutorButton } from "../chat/AskTutorButton";
import { useApp } from "../providers/AppContext";
import { FeedbackBanner } from "./ExerciseEngine";

function renderPassageWithHighlight(passage: string, highlightQuote: string | null) {
  if (!highlightQuote) return passage;
  const idx = passage.indexOf(highlightQuote);
  if (idx === -1) return passage;
  const before = passage.slice(0, idx);
  const after = passage.slice(idx + highlightQuote.length);
  return (
    <>
      {before}
      <mark className="rounded bg-sun-300 px-1 py-0.5 font-semibold text-ink">
        {highlightQuote}
      </mark>
      {after}
    </>
  );
}

export function ExamPracticeView({
  examPractice,
  onScoreChange,
}: {
  examPractice: ExamPracticeData;
  onScoreChange?: (scorePercent: number) => void;
}) {
  const { speakEnglish } = useApp();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [activeEvidence, setActiveEvidence] = useState<Record<string, string | null>>({});

  const clozeBlocks = [
    { key: "notice", data: examPractice.noticeCloze },
    { key: "leaflet", data: examPractice.leafletCloze },
    { key: "clozeText", data: examPractice.clozeText },
    { key: "readingShort", data: examPractice.readingShort },
    { key: "readingLong", data: examPractice.readingLong },
  ].filter((b): b is { key: string; data: ClozeSection } => Boolean(b.data));

  const arrangementItems = examPractice.arrangement?.items ?? [];
  const totalQuestions =
    clozeBlocks.reduce((acc, b) => acc + b.data.questions.length, 0) + arrangementItems.length;

  const recordAnswer = (qKey: string, optIdx: number) => {
    const nextAnswers = { ...answers, [qKey]: optIdx };
    setAnswers(nextAnswers);
    if (totalQuestions === 0 || !onScoreChange) return;

    let correctCount = 0;
    for (const b of clozeBlocks) {
      for (const q of b.data.questions) {
        if (nextAnswers[`${b.key}-${q.number}`] === q.answerIndex) correctCount += 1;
      }
    }
    for (const item of arrangementItems) {
      if (nextAnswers[`arr-${item.id}`] === item.answerIndex) correctCount += 1;
    }
    onScoreChange(Math.round((correctCount / totalQuestions) * 100));
  };

  // Thứ tự đề thật: Thông báo -> Tờ rơi -> Sắp xếp -> Điền khuyết -> Đọc hiểu.
  const blocksBeforeArrangement = clozeBlocks.filter((b) => b.key === "notice" || b.key === "leaflet");
  const blocksAfterArrangement = clozeBlocks.filter((b) => b.key !== "notice" && b.key !== "leaflet");

  const renderClozeBlock = ({ key, data }: { key: string; data: ClozeSection }) => {
    const currentHighlight = activeEvidence[key] ?? null;

    return (
      <section key={key} data-study-section className="card p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <BookOpenCheck className="h-5 w-5 text-brand-600" />
          <h3 className="text-xl font-extrabold text-ink">{data.title}</h3>
        </div>

        <div className="mb-6 whitespace-pre-line rounded-2xl bg-slate-50 p-5 text-[15px] leading-7 text-slate-800 ring-1 ring-slate-200">
          {renderPassageWithHighlight(data.passage, currentHighlight)}
        </div>

        <div className="space-y-4">
          {data.questions.map((q) => {
            const qKey = `${key}-${q.number}`;
            const chosen = answers[qKey];
            const answered = chosen !== undefined;
            const isCorrect = answered && chosen === q.answerIndex;
            const wrongReason =
              answered && !isCorrect && q.whyWrong ? q.whyWrong[String(chosen)] : undefined;

            return (
              <div
                key={qKey}
                data-study-item={`Câu ${q.number}${q.question ? `: ${q.question}` : ` (${data.title})`}`.replace(/\s+/g, " ").slice(0, 140)}
                className="rounded-2xl border border-slate-200 p-4 sm:p-5"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="chip chip-brand">
                    {/* Chỉ hiện kỹ năng sau khi trả lời để nhãn không gợi ý đáp án. */}
                    Câu {q.number} {answered && q.skill ? `· ${q.skill}` : ""}
                  </span>
                  <span className="flex flex-wrap items-center gap-1">
                  <AskTutorButton />
                  {q.evidenceQuote && (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveEvidence((prev) => ({
                          ...prev,
                          [key]: prev[key] === q.evidenceQuote ? null : q.evidenceQuote!,
                        }))
                      }
                      className="btn btn-sun btn-sm"
                    >
                      <Highlighter className="h-3.5 w-3.5" />
                      {currentHighlight === q.evidenceQuote ? "Ẩn dẫn chứng" : "Soi dẫn chứng trong bài"}
                    </button>
                  )}
                  </span>
                </div>

                {q.question && (
                  <p className="mb-3 whitespace-pre-line text-base leading-snug font-bold text-ink">
                    {q.question}
                  </p>
                )}

                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const isThisRight = optIdx === q.answerIndex;
                    const isThisChosen = chosen === optIdx;
                    let style =
                      "border-slate-200 bg-white text-slate-800 hover:border-brand-600 hover:bg-brand-50";
                    if (answered) {
                      if (isThisRight) style = "border-emerald-500 bg-emerald-50 font-bold text-emerald-900";
                      else if (isThisChosen) style = "border-rose-400 bg-rose-50 text-rose-800";
                      else style = "border-slate-200 bg-slate-50 text-slate-400";
                    }

                    return (
                      <button
                        key={`${qKey}-${optIdx}`}
                        type="button"
                        disabled={answered}
                        onClick={() => {
                          if (q.evidenceQuote) {
                            setActiveEvidence((prev) => ({ ...prev, [key]: q.evidenceQuote! }));
                          }
                          recordAnswer(qKey, optIdx);
                        }}
                        className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-[15px] font-medium transition disabled:cursor-default ${style}`}
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-extrabold text-slate-700 shadow-card">
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span>
                          {opt}
                          {answered && isThisChosen && <span className="sr-only"> (bạn đã chọn)</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {answered && (
                  <FeedbackBanner
                    isCorrect={isCorrect}
                    correctAnswerDisplay={q.options[q.answerIndex]}
                    sentenceCompleted={q.sentenceCompleted}
                    sentenceVi={q.sentenceVi}
                    whyWrongSelected={wrongReason}
                    explanationVi={q.explanationVi}
                    onSpeak={q.sentenceCompleted ? () => speakEnglish(q.sentenceCompleted!) : undefined}
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-8">
      {blocksBeforeArrangement.map(renderClozeBlock)}

      {examPractice.arrangement && (
        <section data-study-section className="card p-5 sm:p-6">
          <h3 className="mb-4 text-xl font-extrabold text-ink">{examPractice.arrangement.title}</h3>
          <div className="space-y-4">
            {examPractice.arrangement.items.map((item, index) => {
              const qKey = `arr-${item.id}`;
              const chosen = answers[qKey];
              const answered = chosen !== undefined;
              const isCorrect = answered && chosen === item.answerIndex;

              return (
                <div
                  key={item.id}
                  data-study-item={`Câu ${item.number ?? index + 1}: ${item.instruction}`.slice(0, 140)}
                  className="rounded-2xl border border-slate-200 p-4 sm:p-5"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="chip chip-brand">Câu {item.number ?? index + 1}</span>
                    <AskTutorButton />
                  </div>
                  <p className="mb-3 text-base leading-snug font-bold text-ink">{item.instruction}</p>
                  <div className="mb-4 space-y-2 rounded-2xl bg-slate-50 p-4 text-[15px] leading-relaxed ring-1 ring-slate-200">
                    {Object.entries(item.sentences).map(([letter, text]) => (
                      <div key={letter} className="flex gap-2">
                        <span className="font-bold text-brand-600">{letter}.</span>
                        <span>{text}</span>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {item.options.map((opt, optIdx) => {
                      const isThisRight = optIdx === item.answerIndex;
                      const isThisChosen = chosen === optIdx;
                      let style = "border-slate-200 bg-white hover:border-brand-600 hover:bg-brand-50";
                      if (answered) {
                        if (isThisRight) style = "border-emerald-500 bg-emerald-50 font-bold text-emerald-900";
                        else if (isThisChosen) style = "border-rose-400 bg-rose-50 text-rose-800";
                        else style = "border-slate-200 bg-slate-50 text-slate-400";
                      }

                      return (
                        <button
                          key={`${qKey}-${optIdx}`}
                          type="button"
                          disabled={answered}
                          onClick={() => recordAnswer(qKey, optIdx)}
                          className={`cursor-pointer rounded-2xl border-2 px-4 py-3 text-left text-[15px] font-semibold transition disabled:cursor-default ${style}`}
                        >
                          {String.fromCharCode(65 + optIdx)}. {opt}
                          {answered && isThisChosen && <span className="sr-only"> (bạn đã chọn)</span>}
                        </button>
                      );
                    })}
                  </div>

                  {answered && (
                    <FeedbackBanner
                      isCorrect={isCorrect}
                      correctAnswerDisplay={item.options[item.answerIndex]}
                      explanationVi={item.explanationVi}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {blocksAfterArrangement.map(renderClozeBlock)}
    </div>
  );
}
