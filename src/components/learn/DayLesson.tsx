"use client";

import { ArrowLeft, ArrowRight, Check, Clock, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { StudyDayPage, StudyStep } from "@/core/interfaces/lesson";
import { savePreferredTrack } from "@/lib/preferredTrack";
import { setStudyPlace } from "@/lib/studyFocus";
import { useApp } from "../providers/AppContext";
import { ExamPracticeView } from "./ExamPracticeView";
import { ExerciseEngine } from "./ExerciseEngine";
import { GrammarLesson } from "./GrammarLesson";
import { SpeakingStudio } from "./SpeakingStudio";
import { SupportWords } from "./SupportWords";
import { useUnitProgress } from "./useUnitProgress";
import { VocabCards } from "./VocabCards";

export function DayLesson({ lesson }: { lesson: StudyDayPage }) {
  const { track, number, totalDays, unitId, unitTitle, unitVocabIds, unitDayKeys, day } = lesson;
  const { setActiveStudyContext } = useApp();
  const { progress, masteredIds, status, toggleMastered, masteredError, save, logAttempt } = useUnitProgress(
    track,
    unitId,
    unitVocabIds
  );

  const [current, setCurrent] = useState(0);
  // Bước đã mở vẫn nằm trong trang (ẩn đi) để quay lại không mất đáp án.
  const [opened, setOpened] = useState<number[]>([0]);
  const [justFinished, setJustFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    savePreferredTrack(track);
    setActiveStudyContext({ track, unitId });
    return () => setActiveStudyContext({ track: null, unitId: null });
  }, [track, unitId, setActiveStudyContext]);

  const stepLabel = day.steps[current].label;
  useEffect(() => {
    setStudyPlace(`Ngày ${number}: ${day.title} · ${stepLabel}`, unitId);
  }, [number, day.title, stepLabel, unitId]);
  useEffect(() => () => setStudyPlace(null, null), []);

  const doneKeys = progress?.completedDays.map((d) => d.key) ?? [];
  const alreadyDone = Boolean(progress?.completedAt) || doneKeys.includes(day.key);
  const isLastStep = current === day.steps.length - 1;
  const hasNextDay = number < totalDays;

  const scrollToTop = () => topRef.current?.scrollIntoView({ block: "start" });

  const goTo = (index: number) => {
    setCurrent(index);
    setOpened((prev) => (prev.includes(index) ? prev : [...prev, index]));
    setJustFinished(false);
    scrollToTop();
  };

  const finishDay = async () => {
    setSaving(true);
    setSaveError(false);
    const done = new Set([...doneKeys, day.key]);
    const ok = await save({
      completedDay: day.key,
      ...(unitDayKeys.every((key) => done.has(key)) ? { completed: true } : {}),
    });
    setSaving(false);
    if (!ok) {
      setSaveError(true);
      return;
    }
    setJustFinished(true);
    scrollToTop();
  };

  const renderStep = (step: StudyStep) => {
    switch (step.kind) {
      case "vocab":
        return (
          <>
            <VocabCards
              cards={step.cards}
              masteredIds={masteredIds}
              canMark={status === "ready"}
              onToggle={toggleMastered}
              onRecall={logAttempt("recall")}
            />
            {masteredError && <p className="mt-4 text-sm font-semibold text-rose-700">{masteredError}</p>}
          </>
        );
      case "support":
        return <SupportWords words={step.words} context="bài hôm nay" showAll />;
      case "quiz":
        return <ExerciseEngine title="Kiểm tra nhanh" exercises={step.exercises} onResult={logAttempt("vocab")} />;
      case "exercises":
        return <ExerciseEngine title="Bài tập" exercises={step.exercises} onResult={logAttempt(step.section)} />;
      case "grammar":
        return <GrammarLesson grammar={step.grammar} />;
      case "speaking":
        return <SpeakingStudio dialogues={step.dialogues} onMarkDone={() => void save({ speakingDone: true })} />;
      case "exam":
        return (
          <ExamPracticeView
            examPractice={step.exam}
            // Chỉ lưu điểm khi làm trọn đề, điểm của từng phần lẻ không đại diện cho cả đề.
            onScoreChange={step.isFullTest ? (score) => void save({ examScore: score }) : undefined}
          />
        );
    }
  };

  return (
    <div ref={topRef} className="mx-auto max-w-4xl scroll-mt-28 space-y-6">
      <header>
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-ink">
          <ArrowLeft className="h-4 w-4" />
          Về lộ trình
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="chip chip-sun">
            Ngày {number}/{totalDays}
          </span>
          <span className="chip chip-muted">
            <Clock className="h-3 w-3" />
            Khoảng {day.minutes} phút
          </span>
          {alreadyDone && (
            <span className="chip bg-emerald-100 text-emerald-800">
              <Check className="h-3 w-3" />
              Đã học
            </span>
          )}
        </div>
        <h1 className="mt-3 text-3xl leading-tight font-extrabold text-ink">{day.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{unitTitle}</p>
      </header>

      {justFinished ? (
        <section className="card p-8 text-center sm:p-12">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white">
            <Check className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-2xl font-extrabold text-ink">Xong ngày {number}!</h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {hasNextDay
              ? "Hôm nay vậy là đủ. Mai quay lại học tiếp, hoặc học luôn nếu còn sức."
              : "Bạn đã học hết lộ trình này."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/" className="btn btn-primary">
              Về lộ trình
            </Link>
            {hasNextDay && (
              <Link href={`/learn/${track}/day/${number + 1}`} className="btn btn-ghost">
                Học tiếp ngày {number + 1}
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </section>
      ) : (
        <>
          {day.steps.length > 1 && (
            <ol className="flex gap-2">
              {day.steps.map((step, index) => {
                const isCurrent = index === current;
                const isPast = index < current;
                return (
                  <li key={index} className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => goTo(index)}
                      aria-current={isCurrent ? "step" : undefined}
                      className="group w-full cursor-pointer text-left"
                    >
                      <span
                        className={`block h-1.5 rounded-full transition ${
                          isCurrent ? "bg-ink" : isPast ? "bg-emerald-500" : "bg-slate-300 group-hover:bg-slate-400"
                        }`}
                      />
                      <span
                        className={`mt-2 block text-xs font-bold sm:text-sm ${
                          isCurrent ? "text-ink" : "text-slate-500 group-hover:text-ink"
                        }`}
                      >
                        {index + 1}. {step.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}

          {status === "error" && (
            <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
              Chưa tải được tiến độ của bạn. Hãy tải lại trang trước khi học để không mất phần đã lưu.
            </p>
          )}

          <div data-study-area>
            {day.steps.map((step, index) =>
              opened.includes(index) ? (
                <div key={index} hidden={index !== current}>
                  {renderStep(step)}
                </div>
              ) : null
            )}
          </div>

          {saveError && (
            <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
              Chưa lưu được. Hãy kiểm tra mạng rồi bấm lại.
            </p>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-5">
            {current > 0 ? (
              <button type="button" onClick={() => goTo(current - 1)} className="btn btn-ghost">
                <ArrowLeft className="h-4 w-4" />
                Quay lại
              </button>
            ) : (
              <span />
            )}
            {isLastStep ? (
              <button
                type="button"
                onClick={() => void finishDay()}
                disabled={saving || status !== "ready"}
                className="btn btn-primary"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Hoàn thành ngày {number}
              </button>
            ) : (
              <button type="button" onClick={() => goTo(current + 1)} className="btn btn-primary">
                Tiếp: {day.steps[current + 1].label}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
