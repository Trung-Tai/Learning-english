"use client";

import { ArrowLeft, BookOpen, CheckCircle2, Clock, GraduationCap, MessageSquare, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { LessonSection, UnitPayload } from "@/core/interfaces/lesson";
import { setStudyPlace } from "@/lib/studyFocus";
import { useApp } from "../providers/AppContext";
import { ExamPracticeView } from "./ExamPracticeView";
import { ExerciseEngine } from "./ExerciseEngine";
import { GrammarLesson } from "./GrammarLesson";
import { SpeakingStudio } from "./SpeakingStudio";
import { SupportWords } from "./SupportWords";
import { useUnitProgress } from "./useUnitProgress";
import { VocabCards } from "./VocabCards";

export function UnitWorkspace({ unit }: { unit: UnitPayload }) {
  const { setActiveStudyContext } = useApp();

  const hasVocab = Boolean(unit.vocabulary && unit.vocabulary.length > 0);
  const hasGrammar = Boolean(unit.grammar);
  const hasSpeaking = Boolean(unit.speaking?.dialogues?.length);
  const hasExam = Boolean(unit.examPractice);

  const defaultTab = hasVocab ? "vocab" : hasGrammar ? "grammar" : hasExam ? "exam" : "speaking";
  const [activeTab, setActiveTab] = useState<"vocab" | "grammar" | "speaking" | "exam">(defaultTab);
  const [saveBanner, setSaveBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const vocabIds = useMemo(() => unit.vocabulary?.map((card) => card.id) ?? [], [unit.vocabulary]);
  const {
    masteredIds: masteredVocabIds,
    status: masteredStatus,
    toggleMastered,
    masteredError,
    save: persistProgress,
    logAttempt,
  } = useUnitProgress(unit.track, unit.unitId, vocabIds);

  useEffect(() => {
    setActiveStudyContext({ track: unit.track, unitId: unit.unitId });
    return () => setActiveStudyContext({ track: null, unitId: null });
  }, [unit.track, unit.unitId, setActiveStudyContext]);

  const tabLabel = { vocab: "Từ vựng", grammar: "Ngữ pháp", speaking: "Luyện nói", exam: "Luyện đề" }[activeTab];
  useEffect(() => {
    setStudyPlace(`${unit.title} · ${tabLabel}`, unit.unitId);
  }, [unit.title, unit.unitId, tabLabel]);
  useEffect(() => () => setStudyPlace(null, null), []);

  const handleCompleteUnit = async () => {
    const ok = await persistProgress({ completed: true });
    setSaveBanner(
      ok
        ? { ok, text: "Đã lưu: bạn đã hoàn thành bài học này." }
        : { ok, text: "Chưa lưu được tiến độ. Hãy thử lại, hoặc tải lại trang để đăng nhập lại." }
    );
  };

  const tabs = [
    hasVocab && { id: "vocab" as const, label: "Từ vựng", count: unit.vocabulary?.length, icon: BookOpen },
    hasGrammar && { id: "grammar" as const, label: "Ngữ pháp", icon: Sparkles },
    hasSpeaking && { id: "speaking" as const, label: "Luyện nói", icon: MessageSquare },
    hasExam && { id: "exam" as const, label: "Luyện đề", icon: GraduationCap },
  ].filter(Boolean) as Array<{
    id: "vocab" | "grammar" | "speaking" | "exam";
    label: string;
    count?: number;
    icon: typeof BookOpen;
  }>;

  const supportWords = (section: LessonSection) =>
    unit.supportVocabulary?.filter((w) => w.section === section) ?? [];
  const isWorker = unit.track === "worker_fast_track";
  const vocabTotal = unit.vocabulary?.length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="btn btn-ghost btn-sm">
          <ArrowLeft className="h-4 w-4" />
          Về lộ trình
        </Link>

        <button type="button" onClick={() => void handleCompleteUnit()} className="btn btn-primary btn-sm">
          <CheckCircle2 className="h-4 w-4 text-sun-300" />
          Đánh dấu hoàn thành bài
        </button>
      </div>

      {masteredError && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {masteredError}
        </div>
      )}

      {saveBanner && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
            saveBanner.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {saveBanner.text}
        </div>
      )}

      {/* Tiêu đề bài học */}
      <header className="relative overflow-hidden rounded-3xl bg-ink p-6 text-white shadow-pop sm:p-9">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-brand-600/70 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute right-48 -bottom-28 h-52 w-52 rounded-full bg-sun-300/20 blur-3xl"
        />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip chip-sun">{isWorker ? "Đi làm cấp tốc" : "THPT 8+"}</span>
            <span className="chip bg-white/15 text-white">
              {isWorker ? `Trình độ ${unit.level}` : `Level ${unit.level}${unit.cefr ? ` · ${unit.cefr}` : ""}`}
            </span>
            {unit.targetScore && (
              <span className="chip bg-white/15 text-white">Mục tiêu {unit.targetScore} điểm</span>
            )}
            {unit.estimatedMinutes && (
              <span className="chip bg-white/15 text-white">
                <Clock className="h-3 w-3" />
                Khoảng {unit.estimatedMinutes} phút
              </span>
            )}
          </div>
          <h1 className="mt-4 max-w-3xl text-3xl leading-tight font-extrabold sm:text-4xl">{unit.title}</h1>
          {unit.learningGoal && (
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-white/75 sm:text-base">{unit.learningGoal}</p>
          )}
        </div>
      </header>

      {/* Các phần của bài */}
      {tabs.length > 1 && (
        <div
          role="tablist"
          className="no-scrollbar flex gap-1 overflow-x-auto rounded-full border border-slate-200 bg-white p-1.5 shadow-card"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2.5 text-sm font-bold whitespace-nowrap transition sm:px-4 ${
                  isActive ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-100 hover:text-ink"
                }`}
              >
                <Icon className={`hidden h-4 w-4 sm:block ${isActive ? "text-sun-300" : ""}`} />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-px text-xs ${
                      isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div data-study-area>
      {/* TỪ VỰNG */}
      {activeTab === "vocab" && unit.vocabulary && (
        <div className="space-y-10">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${vocabTotal ? (masteredVocabIds.length / vocabTotal) * 100 : 0}%` }}
                />
              </div>
              <span className="text-xs font-bold text-slate-600 tabular-nums">
                {masteredStatus === "loading"
                  ? "Đang tải tiến độ..."
                  : `Đã thuộc ${masteredVocabIds.length}/${vocabTotal} từ`}
              </span>
            </div>
            {masteredStatus === "error" && (
              <p className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                Chưa tải được các từ bạn đã thuộc nên tạm thời chưa đánh dấu được. Hãy tải lại trang.
              </p>
            )}

            <VocabCards
              cards={unit.vocabulary}
              masteredIds={masteredVocabIds}
              canMark={masteredStatus === "ready"}
              onToggle={toggleMastered}
              onRecall={logAttempt("recall")}
            />
          </div>

          <SupportWords words={supportWords("vocabulary")} context="câu ví dụ và bài tập từ vựng" />

          {unit.vocabularyExercises && unit.vocabularyExercises.length > 0 && (
            <ExerciseEngine
              title="Bài tập từ vựng"
              exercises={unit.vocabularyExercises}
              onResult={logAttempt("vocab")}
            />
          )}
        </div>
      )}

      {/* NGỮ PHÁP */}
      {activeTab === "grammar" && unit.grammar && (
        <div className="space-y-10">
          <SupportWords words={supportWords("grammar")} context="phần ngữ pháp" />

          <GrammarLesson grammar={unit.grammar} />

          {unit.grammar.exercises && unit.grammar.exercises.length > 0 && (
            <ExerciseEngine
              title="Bài tập ngữ pháp"
              exercises={unit.grammar.exercises}
              onResult={logAttempt("grammar")}
            />
          )}
        </div>
      )}

      {/* LUYỆN NÓI */}
      {activeTab === "speaking" && unit.speaking && (
        <div className="space-y-10">
          <SupportWords words={supportWords("speaking")} context="các đoạn hội thoại" />
          <SpeakingStudio
            dialogues={unit.speaking.dialogues}
            onMarkDone={() => void persistProgress({ speakingDone: true })}
          />
        </div>
      )}

      {/* LUYỆN ĐỀ */}
      {activeTab === "exam" && unit.examPractice && (
        <div className="space-y-10">
          <SupportWords words={supportWords("exam")} context="đề" />
          <ExamPracticeView
            examPractice={unit.examPractice}
            onScoreChange={(score) => void persistProgress({ examScore: score })}
          />
        </div>
      )}
      </div>
    </div>
  );
}
