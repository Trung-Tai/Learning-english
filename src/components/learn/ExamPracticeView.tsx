"use client";

import { BookOpenCheck, Highlighter } from "lucide-react";
import { useState } from "react";
import { useApp } from "../providers/AppContext";
import { FeedbackBanner } from "./ExerciseEngine";

interface ExamQuestion {
  number: number;
  skill?: string;
  question?: string;
  options: string[];
  answerIndex: number;
  sentenceCompleted?: string;
  sentenceVi?: string;
  evidenceQuote?: string;
  explanationVi: string;
  whyWrong?: Record<string, string>;
}

interface ClozeSection {
  title: string;
  passage: string;
  questions: ExamQuestion[];
}

interface ArrangementItem {
  id: string;
  instruction: string;
  sentences: Record<string, string>;
  options: string[];
  answerIndex: number;
  explanationVi: string;
}

export interface ExamPracticeData {
  noticeCloze?: ClozeSection;
  leafletCloze?: ClozeSection;
  clozeText?: ClozeSection;
  arrangement?: {
    title: string;
    items: ArrangementItem[];
  };
  readingShort?: ClozeSection;
  readingLong?: ClozeSection;
}

function renderPassageWithHighlight(passage: string, highlightQuote: string | null) {
  if (!highlightQuote) return passage;
  const idx = passage.indexOf(highlightQuote);
  if (idx === -1) return passage;
  const before = passage.slice(0, idx);
  const after = passage.slice(idx + highlightQuote.length);
  return (
    <>
      {before}
      <mark className="rounded bg-[#FFF1A6] px-1 py-0.5 font-semibold text-[#1E293B]">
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

  const recordAnswer = (qKey: string, optIdx: number, allKeysCount: number, isCorrectMap: Record<string, boolean>) => {
    const nextAnswers = { ...answers, [qKey]: optIdx };
    setAnswers(nextAnswers);
    if (allKeysCount > 0 && onScoreChange) {
      const correctCount = Object.entries(isCorrectMap).filter(([, ok]) => ok).length;
      onScoreChange(Math.round((correctCount / allKeysCount) * 100));
    }
  };

  // Compute total exam questions for score tracking
  const totalQuestions =
    clozeBlocks.reduce((acc, b) => acc + b.data.questions.length, 0) +
    (examPractice.arrangement?.items.length ?? 0);

  return (
    <div className="space-y-8">
      {clozeBlocks.map(({ key, data }) => {
        const currentHighlight = activeEvidence[key] ?? null;

        return (
          <section key={key} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <BookOpenCheck className="h-5 w-5 text-[#4682B4]" />
              <h3 className="text-lg font-bold text-[#1E293B]">{data.title}</h3>
            </div>

            <div className="mb-5 whitespace-pre-line rounded-xl border border-[#4682B4]/20 bg-[#F7FAFC] p-4 text-sm leading-relaxed text-slate-800">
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
                  <div key={qKey} className="rounded-xl border border-slate-200 p-4">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded bg-[#EAF2F8] px-2 py-0.5 text-xs font-bold text-[#4682B4]">
                        Câu {q.number} {q.skill ? `· ${q.skill}` : ""}
                      </span>
                      {q.evidenceQuote && (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveEvidence((prev) => ({
                              ...prev,
                              [key]: prev[key] === q.evidenceQuote ? null : q.evidenceQuote!,
                            }))
                          }
                          className="flex items-center gap-1 rounded-lg bg-[#FFF1A6] px-2.5 py-1 text-xs font-bold text-[#1E293B] hover:bg-[#f2dc6b]"
                        >
                          <Highlighter className="h-3.5 w-3.5" />
                          {currentHighlight === q.evidenceQuote ? "Ẩn dẫn chứng" : "Soi dẫn chứng trong bài"}
                        </button>
                      )}
                    </div>

                    {q.question && (
                      <p className="mb-3 whitespace-pre-line text-sm font-semibold text-[#1E293B]">
                        {q.question}
                      </p>
                    )}

                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt, optIdx) => {
                        const isThisRight = optIdx === q.answerIndex;
                        const isThisChosen = chosen === optIdx;
                        let style =
                          "border-slate-200 bg-white text-slate-800 hover:border-[#4682B4] hover:bg-[#EAF2F8]";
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
                              const correctMap: Record<string, boolean> = {};
                              for (const b of clozeBlocks) {
                                for (const bq of b.data.questions) {
                                  const k = `${b.key}-${bq.number}`;
                                  const val = k === qKey ? optIdx : answers[k];
                                  if (val !== undefined) correctMap[k] = val === bq.answerIndex;
                                }
                              }
                              for (const arr of examPractice.arrangement?.items ?? []) {
                                const k = `arr-${arr.id}`;
                                const val = answers[k];
                                if (val !== undefined) correctMap[k] = val === arr.answerIndex;
                              }
                              recordAnswer(qKey, optIdx, totalQuestions, correctMap);
                            }}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${style}`}
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            <span>{opt}</span>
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
      })}

      {examPractice.arrangement && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-[#1E293B]">{examPractice.arrangement.title}</h3>
          <div className="space-y-4">
            {examPractice.arrangement.items.map((item) => {
              const qKey = `arr-${item.id}`;
              const chosen = answers[qKey];
              const answered = chosen !== undefined;
              const isCorrect = answered && chosen === item.answerIndex;

              return (
                <div key={item.id} className="rounded-xl border border-slate-200 p-4">
                  <p className="mb-3 text-sm font-semibold text-[#1E293B]">{item.instruction}</p>
                  <div className="mb-4 space-y-1.5 rounded-xl bg-[#F7FAFC] p-3 text-sm">
                    {Object.entries(item.sentences).map(([letter, text]) => (
                      <div key={letter} className="flex gap-2">
                        <span className="font-bold text-[#4682B4]">{letter}.</span>
                        <span>{text}</span>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {item.options.map((opt, optIdx) => {
                      const isThisRight = optIdx === item.answerIndex;
                      const isThisChosen = chosen === optIdx;
                      let style = "border-slate-200 bg-white hover:border-[#4682B4] hover:bg-[#EAF2F8]";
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
                            const correctMap: Record<string, boolean> = { [qKey]: optIdx === item.answerIndex };
                            for (const b of clozeBlocks) {
                              for (const bq of b.data.questions) {
                                const k = `${b.key}-${bq.number}`;
                                if (answers[k] !== undefined) correctMap[k] = answers[k] === bq.answerIndex;
                              }
                            }
                            recordAnswer(qKey, optIdx, totalQuestions, correctMap);
                          }}
                          className={`rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${style}`}
                        >
                          {String.fromCharCode(65 + optIdx)}. {opt}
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
    </div>
  );
}
