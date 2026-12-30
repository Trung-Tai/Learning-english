"use client";

import { CheckCircle2, RotateCcw, Volume2, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import type { ExerciseItem } from "@/core/interfaces/lesson";
import { AskTutorButton } from "../chat/AskTutorButton";
import { useApp } from "../providers/AppContext";

interface ExerciseEngineProps {
  title: string;
  exercises: ExerciseItem[];
  onResult?: (questionId: string, isCorrect: boolean, selectedAnswer: string) => void;
}

/** Tên dạng bài hiển thị cho người học (thay cho mã nội bộ như "context_fill"). */
const TYPE_LABELS: Record<string, string> = {
  multiple_choice: "Trắc nghiệm",
  context_fill: "Điền từ theo ngữ cảnh",
  error_spot: "Chọn câu đúng",
  word_family: "Từ loại",
  word_form_mcq: "Từ loại",
  collocation_phrasal: "Cụm từ cố định",
  preposition_mcq: "Giới từ",
  article_mcq: "Mạo từ",
  gerund_mcq: "V-ing / To-V",
  to_infinitive_mcq: "V-ing / To-V",
  passive_mcq: "Câu bị động",
  reduced_relative_mcq: "Rút gọn mệnh đề",
  sentence_rewrite: "Viết lại câu",
};

/** Tên ngắn của câu, hiện trong khung chat AI khi hỏi về câu này. */
function itemTitle(ex: ExerciseItem, index: number): string {
  return `Câu ${index + 1}: ${ex.question ?? ex.promptVi ?? ex.instruction ?? ""}`.replace(/\s+/g, " ").slice(0, 140);
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function ExerciseEngine({ title, exercises, onResult }: ExerciseEngineProps) {
  const { speakEnglish } = useApp();
  const [selectedOptions, setSelectedOptions] = useState<Record<string, number>>({});
  const [typedAnswers, setTypedAnswers] = useState<Record<string, string>>({});
  const [typedSubmitted, setTypedSubmitted] = useState<Record<string, boolean>>({});
  const [wordChipsState, setWordChipsState] = useState<Record<string, number[]>>({});
  const [wordOrderSubmitted, setWordOrderSubmitted] = useState<Record<string, boolean>>({});

  // Matching exercise state
  const [selectedLeft, setSelectedLeft] = useState<Record<string, string | null>>({});
  const [matchedPairs, setMatchedPairs] = useState<Record<string, string[]>>({});
  const [matchError, setMatchError] = useState<Record<string, string | null>>({});

  // Retry queue state
  const [retryOnlyMode, setRetryOnlyMode] = useState(false);

  const wrongIds = useMemo(() => {
    const wrong: string[] = [];
    for (const ex of exercises) {
      if (ex.options && ex.answerIndex !== undefined && selectedOptions[ex.id] !== undefined) {
        if (selectedOptions[ex.id] !== ex.answerIndex) wrong.push(ex.id);
      } else if (ex.type === "typing_recall" && typedSubmitted[ex.id]) {
        const val = normalizeText(typedAnswers[ex.id] ?? "");
        const expected = normalizeText(ex.answer ?? "");
        const variants = (ex.acceptVariants ?? []).map(normalizeText);
        if (val !== expected && !variants.includes(val)) wrong.push(ex.id);
      } else if (ex.type === "word_order" && wordOrderSubmitted[ex.id]) {
        const indices = wordChipsState[ex.id] ?? [];
        const built = indices.map((i) => ex.scrambledWords?.[i] ?? "").join(" ");
        if (normalizeText(built) !== normalizeText(ex.answerSentence ?? "")) wrong.push(ex.id);
      }
    }
    return wrong;
  }, [exercises, selectedOptions, typedAnswers, typedSubmitted, wordChipsState, wordOrderSubmitted]);

  const visibleExercises = retryOnlyMode
    ? exercises.filter((e) => wrongIds.includes(e.id))
    : exercises;

  const handleStartRetryWrong = () => {
    const nextSelected = { ...selectedOptions };
    const nextTypedSub = { ...typedSubmitted };
    const nextWordSub = { ...wordOrderSubmitted };
    const nextChips = { ...wordChipsState };

    for (const id of wrongIds) {
      delete nextSelected[id];
      delete nextTypedSub[id];
      delete nextWordSub[id];
      delete nextChips[id];
    }

    setSelectedOptions(nextSelected);
    setTypedSubmitted(nextTypedSub);
    setWordOrderSubmitted(nextWordSub);
    setWordChipsState(nextChips);
    setRetryOnlyMode(true);
  };

  if (exercises.length === 0) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-2xl font-extrabold text-ink">{title}</h3>
        <div className="flex items-center gap-2">
          {wrongIds.length > 0 && !retryOnlyMode && (
            <button
              type="button"
              onClick={handleStartRetryWrong}
              className="btn btn-sun btn-sm"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Làm lại {wrongIds.length} câu sai
            </button>
          )}
          {retryOnlyMode && (
            <button
              type="button"
              onClick={() => setRetryOnlyMode(false)}
              className="btn btn-ghost btn-sm"
            >
              Hiện tất cả ({exercises.length})
            </button>
          )}
        </div>
      </div>

      {retryOnlyMode && visibleExercises.length === 0 && (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <p className="font-bold text-emerald-800">Tuyệt vời! Bạn đã sửa đúng toàn bộ câu sai.</p>
          <button
            type="button"
            onClick={() => setRetryOnlyMode(false)}
            className="btn btn-primary btn-sm mt-3"
          >
            Quay lại danh sách đầy đủ
          </button>
        </div>
      )}

      {visibleExercises.map((ex, idx) => {
        // 1. MATCHING EXERCISE
        if (ex.type === "matching" && ex.pairs) {
          const matched = matchedPairs[ex.id] ?? [];
          const currentLeft = selectedLeft[ex.id] ?? null;
          const rightOptions = [...ex.pairs].sort((a, b) => a.right.localeCompare(b.right));

          return (
            <div key={ex.id} data-study-item={itemTitle(ex, idx)} className="card p-5 sm:p-6">
              <div className="mb-3 flex items-center justify-between">
                <span className="chip chip-brand">
                  Câu {idx + 1} · Ghép cặp
                </span>
                <span className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  Đã ghép {matched.length}/{ex.pairs.length}
                  <AskTutorButton />
                </span>
              </div>
              <p className="mb-4 text-sm font-semibold text-slate-800">{ex.instruction}</p>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  {ex.pairs.map((p) => {
                    const isDone = matched.includes(p.left);
                    const isActive = currentLeft === p.left;
                    return (
                      <button
                        key={p.left}
                        type="button"
                        disabled={isDone}
                        onClick={() => setSelectedLeft((prev) => ({ ...prev, [ex.id]: p.left }))}
                        className={`w-full cursor-pointer rounded-2xl border-2 px-4 py-3 text-left text-sm font-bold transition disabled:cursor-default ${
                          isDone
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : isActive
                              ? "border-brand-600 bg-sun-200 text-ink"
                              : "border-slate-200 bg-slate-50 hover:border-brand-600"
                        }`}
                      >
                        {p.left}
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-2">
                  {rightOptions.map((p) => {
                    const isDone = matched.includes(p.left);
                    return (
                      <button
                        key={p.right}
                        type="button"
                        disabled={isDone || !currentLeft}
                        onClick={() => {
                          if (!currentLeft) return;
                          if (currentLeft === p.left) {
                            const updated = [...matched, p.left];
                            setMatchedPairs((prev) => ({ ...prev, [ex.id]: updated }));
                            setSelectedLeft((prev) => ({ ...prev, [ex.id]: null }));
                            setMatchError((prev) => ({ ...prev, [ex.id]: null }));
                            speakEnglish(p.exampleEn);
                            if (updated.length === ex.pairs?.length) {
                              onResult?.(ex.id, true, "matched_all");
                            }
                          } else {
                            setMatchError((prev) => ({
                              ...prev,
                              [ex.id]: `'${currentLeft}' không đi với '${p.right}'. Thử cặp khác nhé!`,
                            }));
                            onResult?.(ex.id, false, `${currentLeft}->${p.right}`);
                          }
                        }}
                        className={`w-full cursor-pointer rounded-2xl border-2 px-4 py-3 text-left text-sm transition disabled:cursor-default ${
                          isDone
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : currentLeft
                              ? "border-slate-200 bg-white hover:border-brand-600 hover:bg-brand-50"
                              : "border-slate-200 bg-slate-50 text-slate-400"
                        }`}
                      >
                        <div className="font-semibold">{p.right}</div>
                        {isDone && (
                          <div className="mt-0.5 text-xs text-emerald-700">
                            {p.meaningVi} — &ldquo;{p.exampleEn}&rdquo;
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {matchError[ex.id] && (
                <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {matchError[ex.id]}
                </p>
              )}
            </div>
          );
        }

        // 2. TYPING RECALL EXERCISE
        if (ex.type === "typing_recall") {
          const submitted = Boolean(typedSubmitted[ex.id]);
          const val = typedAnswers[ex.id] ?? "";
          const normVal = normalizeText(val);
          const expected = normalizeText(ex.answer ?? "");
          const variants = (ex.acceptVariants ?? []).map(normalizeText);
          const isCorrect = submitted && (normVal === expected || variants.includes(normVal));

          return (
            <div key={ex.id} data-study-item={itemTitle(ex, idx)} className="card p-5 sm:p-6">
              <div className="mb-2 flex items-center justify-between">
                <span className="chip chip-brand">
                  Câu {idx + 1} · Gõ lại từ
                </span>
                <span className="flex items-center gap-2">
                  {ex.hintFirstLetter && (
                    <span className="rounded-md bg-sun-200 px-2 py-0.5 font-mono text-xs font-bold text-ink">
                      Gợi ý: {ex.hintFirstLetter}
                    </span>
                  )}
                  <AskTutorButton />
                </span>
              </div>
              <p className="mb-3 text-sm font-semibold text-slate-800">{ex.promptVi}</p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!val.trim()) return;
                  setTypedSubmitted((prev) => ({ ...prev, [ex.id]: true }));
                  const ok = normVal === expected || variants.includes(normVal);
                  onResult?.(ex.id, ok, val);
                  if (ex.sentenceCompleted) speakEnglish(ex.sentenceCompleted);
                }}
                className="flex flex-wrap gap-2"
              >
                <input
                  type="text"
                  value={val}
                  disabled={submitted}
                  onChange={(e) => setTypedAnswers((prev) => ({ ...prev, [ex.id]: e.target.value }))}
                  placeholder="Nhập từ tiếng Anh..."
                  className="input min-w-[200px] flex-1"
                />
                {!submitted ? (
                  <button
                    type="submit"
                    className="btn btn-primary"
                  >
                    Kiểm tra
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setTypedSubmitted((prev) => ({ ...prev, [ex.id]: false }));
                      setTypedAnswers((prev) => ({ ...prev, [ex.id]: "" }));
                    }}
                    className="btn btn-ghost btn-sm"
                  >
                    Thử lại
                  </button>
                )}
              </form>

              {submitted && (
                <FeedbackBanner
                  isCorrect={isCorrect}
                  correctAnswerDisplay={ex.answer}
                  sentenceCompleted={ex.sentenceCompleted}
                  sentenceVi={ex.sentenceVi}
                  explanationVi={ex.explanationVi}
                  onSpeak={() => ex.sentenceCompleted && speakEnglish(ex.sentenceCompleted)}
                />
              )}
            </div>
          );
        }

        // 3. WORD ORDER EXERCISE
        if (ex.type === "word_order" && ex.scrambledWords) {
          const picked = wordChipsState[ex.id] ?? [];
          const submitted = Boolean(wordOrderSubmitted[ex.id]);
          const built = picked.map((i) => ex.scrambledWords![i]).join(" ");
          const isCorrect = submitted && normalizeText(built) === normalizeText(ex.answerSentence ?? "");

          return (
            <div key={ex.id} data-study-item={itemTitle(ex, idx)} className="card p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <span className="chip chip-brand">Câu {idx + 1} · Sắp xếp câu</span>
                <AskTutorButton />
              </div>
              <p className="mt-2 mb-3 text-sm font-semibold text-slate-800">{ex.instruction}</p>

              <div className="mb-3 min-h-[56px] rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/50 p-3">
                {picked.length === 0 ? (
                  <span className="text-xs text-slate-400">Bấm vào các mảnh từ bên dưới để ghép câu...</span>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {picked.map((chipIdx, pos) => (
                      <button
                        key={`${chipIdx}-${pos}`}
                        type="button"
                        disabled={submitted}
                        onClick={() =>
                          setWordChipsState((prev) => ({
                            ...prev,
                            [ex.id]: (prev[ex.id] ?? []).filter((_, p) => p !== pos),
                          }))
                        }
                        className="cursor-pointer rounded-xl bg-sun-300 px-3.5 py-1.5 text-sm font-bold text-ink shadow-sm"
                      >
                        {ex.scrambledWords![chipIdx]}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mb-4 flex flex-wrap gap-2">
                {ex.scrambledWords.map((word, chipIdx) => {
                  const used = picked.includes(chipIdx);
                  return (
                    <button
                      key={`${word}-${chipIdx}`}
                      type="button"
                      disabled={used || submitted}
                      onClick={() =>
                        setWordChipsState((prev) => ({
                          ...prev,
                          [ex.id]: [...(prev[ex.id] ?? []), chipIdx],
                        }))
                      }
                      className={`cursor-pointer rounded-xl border-2 px-3.5 py-1.5 text-sm font-semibold transition disabled:cursor-default ${
                        used
                          ? "border-slate-200 bg-slate-100 text-slate-300"
                          : "border-slate-300 bg-white text-slate-800 hover:border-brand-600 hover:bg-brand-50"
                      }`}
                    >
                      {word}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2">
                {!submitted ? (
                  <>
                    <button
                      type="button"
                      disabled={picked.length !== ex.scrambledWords.length}
                      onClick={() => {
                        setWordOrderSubmitted((prev) => ({ ...prev, [ex.id]: true }));
                        const ok = normalizeText(built) === normalizeText(ex.answerSentence ?? "");
                        onResult?.(ex.id, ok, built);
                        if (ex.sentenceCompleted) speakEnglish(ex.sentenceCompleted);
                      }}
                      className="btn btn-primary"
                    >
                      Kiểm tra câu
                    </button>
                    <button
                      type="button"
                      onClick={() => setWordChipsState((prev) => ({ ...prev, [ex.id]: [] }))}
                      className="btn btn-ghost btn-sm"
                    >
                      Xếp lại
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setWordOrderSubmitted((prev) => ({ ...prev, [ex.id]: false }));
                      setWordChipsState((prev) => ({ ...prev, [ex.id]: [] }));
                    }}
                    className="btn btn-ghost btn-sm"
                  >
                    Làm lại câu này
                  </button>
                )}
              </div>

              {submitted && (
                <FeedbackBanner
                  isCorrect={isCorrect}
                  correctAnswerDisplay={ex.answerSentence}
                  sentenceCompleted={ex.sentenceCompleted}
                  sentenceVi={ex.sentenceVi}
                  explanationVi={ex.explanationVi}
                  onSpeak={() => ex.sentenceCompleted && speakEnglish(ex.sentenceCompleted)}
                />
              )}
            </div>
          );
        }

        // 4. MULTIPLE CHOICE & VARIANTS
        const chosen = selectedOptions[ex.id];
        const answered = chosen !== undefined;
        const isCorrect = answered && chosen === ex.answerIndex;
        const wrongReason =
          answered && !isCorrect && ex.whyWrong ? ex.whyWrong[String(chosen)] : undefined;

        return (
          <div key={ex.id} data-study-item={itemTitle(ex, idx)} className="card p-5 sm:p-6">
            <div className="mb-2 flex items-center justify-between">
              <span className="chip chip-brand">
                Câu {idx + 1} · {TYPE_LABELS[ex.type] ?? "Trắc nghiệm"}
              </span>
              <span className="flex items-center">
                {ex.sentenceCompleted && (
                  <button
                    type="button"
                    onClick={() => speakEnglish(ex.sentenceCompleted!)}
                    className="flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold text-brand-700 hover:bg-brand-50"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Nghe mẫu
                  </button>
                )}
                <AskTutorButton />
              </span>
            </div>

            <p className="mb-4 whitespace-pre-line text-lg leading-snug font-bold text-ink">{ex.question}</p>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {(ex.options ?? []).map((opt, optIdx) => {
                const isThisChosen = chosen === optIdx;
                const isThisRight = optIdx === ex.answerIndex;
                let style = "border-slate-200 bg-white text-slate-800 hover:border-brand-600 hover:bg-brand-50";
                if (answered) {
                  if (isThisRight) {
                    style = "border-emerald-500 bg-emerald-50 text-emerald-900 font-bold";
                  } else if (isThisChosen) {
                    style = "border-rose-400 bg-rose-50 text-rose-800";
                  } else {
                    style = "border-slate-200 bg-slate-50 text-slate-400";
                  }
                }

                return (
                  <button
                    key={`${ex.id}-${optIdx}`}
                    type="button"
                    disabled={answered}
                    onClick={() => {
                      setSelectedOptions((prev) => ({ ...prev, [ex.id]: optIdx }));
                      const ok = optIdx === ex.answerIndex;
                      onResult?.(ex.id, ok, opt);
                      if (ex.sentenceCompleted) speakEnglish(ex.sentenceCompleted);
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
                correctAnswerDisplay={
                  ex.answerIndex !== undefined && ex.options ? ex.options[ex.answerIndex] : undefined
                }
                sentenceCompleted={ex.sentenceCompleted}
                sentenceVi={ex.sentenceVi}
                whyWrongSelected={wrongReason}
                explanationVi={ex.explanationVi}
                onSpeak={() => ex.sentenceCompleted && speakEnglish(ex.sentenceCompleted)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function FeedbackBanner({
  isCorrect,
  correctAnswerDisplay,
  sentenceCompleted,
  sentenceVi,
  whyWrongSelected,
  explanationVi,
  onSpeak,
}: {
  isCorrect: boolean;
  correctAnswerDisplay?: string;
  sentenceCompleted?: string;
  sentenceVi?: string;
  whyWrongSelected?: string;
  explanationVi?: string;
  onSpeak?: () => void;
}) {
  return (
    <div
      className={`mt-4 rounded-2xl border p-4 text-sm ${
        isCorrect ? "border-emerald-200 bg-emerald-50" : "border-amber-300 bg-sun-50"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 font-bold">
          {isCorrect ? (
            <>
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <span className="text-emerald-800">Chính xác!</span>
            </>
          ) : (
            <>
              <XCircle className="h-5 w-5 text-rose-600" />
              <span className="text-rose-700">
                Chưa đúng — Đáp án đúng là{" "}
                <span className="rounded bg-sun-200 px-1.5 py-0.5 text-ink">
                  {correctAnswerDisplay}
                </span>
              </span>
            </>
          )}
        </div>
        {onSpeak && sentenceCompleted && (
          <button
            type="button"
            onClick={onSpeak}
            className="btn btn-primary btn-sm shrink-0"
          >
            <Volume2 className="h-3.5 w-3.5" />
            Nghe câu đúng
          </button>
        )}
      </div>

      {sentenceCompleted && (
        <div className="mt-3 rounded-xl bg-white p-3">
          <div className="font-semibold text-ink">Câu hoàn chỉnh: {sentenceCompleted}</div>
          {sentenceVi && <div className="mt-0.5 text-slate-600">Nghĩa: {sentenceVi}</div>}
        </div>
      )}

      {whyWrongSelected && (
        <div className="mt-2.5 rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800">
          <strong>Vì sao lựa chọn của bạn chưa đúng:</strong> {whyWrongSelected}
        </div>
      )}

      {explanationVi && (
        <div className="mt-2.5 text-sm leading-relaxed text-slate-700">
          <strong>Giải thích:</strong> {explanationVi}
        </div>
      )}
    </div>
  );
}
