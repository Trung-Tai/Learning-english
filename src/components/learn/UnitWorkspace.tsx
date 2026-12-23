"use client";

import { ArrowLeft, BookOpen, CheckCircle2, FileText, GraduationCap, MessageSquare, Sparkles, Volume2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "../providers/AppContext";
import { ExamPracticeView, type ExamPracticeData } from "./ExamPracticeView";
import { ExerciseEngine, type ExerciseItem } from "./ExerciseEngine";
import { SpeakingStudio } from "./SpeakingStudio";

interface VocabCard {
  id: string;
  word: string;
  ipa: string;
  pos: string;
  level: string;
  meaningVi: string;
  pastForm?: string;
  pastParticiple?: string;
  wordFamily?: string[];
  collocations?: string[];
  exampleEn: string;
  exampleVi: string;
}

interface GrammarBlock {
  id: string;
  title: string;
  summary: string;
  tenses?: Array<{
    name: string;
    formulas: Record<string, string>;
    signals?: string[];
    whenToUse?: Array<{ situation: string; en: string; vi: string }>;
  }>;
  whenToUse?: Array<{ type: string; rule: string; exampleEn: string; exampleVi: string }>;
  whenNotToUse?: Array<{
    rule: string;
    explanation?: string;
    verbs?: string[];
    wrong: string;
    right: string;
  }>;
  exercises?: ExerciseItem[];
}

export interface UnitPayload {
  unitId: string;
  track: "worker_fast_track" | "thpt_8plus";
  level: string | number;
  targetScore?: string;
  cefr?: string;
  title: string;
  learningGoal?: string;
  estimatedMinutes?: number;
  vocabulary?: VocabCard[];
  vocabularyExercises?: ExerciseItem[];
  grammar?: GrammarBlock;
  speaking?: {
    dialogues: Array<{
      id: string;
      title: string;
      context: string;
      turns: Array<{ speaker: string; en: string; vi: string; pronunciationTip?: string }>;
      roleplayChallenge?: { promptVi: string; suggestedPattern: string };
    }>;
  };
  examPractice?: ExamPracticeData;
}

export function UnitWorkspace({ unit }: { unit: UnitPayload }) {
  const { user, speakEnglish, setActiveStudyContext } = useApp();

  const hasVocab = Boolean(unit.vocabulary && unit.vocabulary.length > 0);
  const hasGrammar = Boolean(unit.grammar);
  const hasSpeaking = Boolean(unit.speaking?.dialogues?.length);
  const hasExam = Boolean(unit.examPractice);

  const defaultTab = hasVocab ? "vocab" : hasGrammar ? "grammar" : hasExam ? "exam" : "speaking";
  const [activeTab, setActiveTab] = useState<"vocab" | "grammar" | "speaking" | "exam">(defaultTab);
  const [masteredVocabIds, setMasteredVocabIds] = useState<string[]>([]);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  useEffect(() => {
    setActiveStudyContext({ track: unit.track, unitId: unit.unitId });
    return () => setActiveStudyContext({ track: null, unitId: null });
  }, [unit.track, unit.unitId, setActiveStudyContext]);

  const persistProgress = async (patch: Record<string, unknown>) => {
    if (!user) return;
    try {
      await fetch(`/api/v1/progress/${encodeURIComponent(unit.unitId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ track: unit.track, ...patch }),
      });
    } catch {
      // Ignore if DB unavailable
    }
  };

  const logAttempt = (section: "vocab" | "grammar" | "exam") => {
    return (questionId: string, isCorrect: boolean, selectedAnswer: string) => {
      if (!user) return;
      fetch("/api/v1/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          unitId: unit.unitId,
          section,
          questionId,
          isCorrect,
          selectedAnswer,
        }),
      }).catch(() => {});
    };
  };

  const toggleMastered = (id: string) => {
    const next = masteredVocabIds.includes(id)
      ? masteredVocabIds.filter((x) => x !== id)
      : [...masteredVocabIds, id];
    setMasteredVocabIds(next);
    void persistProgress({ vocabMastered: next.length });
  };

  const handleCompleteUnit = async () => {
    await persistProgress({
      vocabMastered: masteredVocabIds.length,
      completed: true,
    });
    setSaveBanner(
      user
        ? "Đã lưu hoàn thành bài học vào PostgreSQL!"
        : "Bạn đang học ở chế độ Khách — đăng nhập để lưu tiến độ vĩnh viễn vào tài khoản."
    );
  };

  const tabs = [
    hasVocab && { id: "vocab" as const, label: `Từ vựng (${unit.vocabulary?.length ?? 0})`, icon: BookOpen },
    hasGrammar && { id: "grammar" as const, label: "Ngữ pháp & Bài tập", icon: Sparkles },
    hasSpeaking && { id: "speaking" as const, label: "Luyện nói (Mic)", icon: MessageSquare },
    hasExam && { id: "exam" as const, label: "Luyện đề 2025+", icon: GraduationCap },
  ].filter(Boolean) as Array<{ id: "vocab" | "grammar" | "speaking" | "exam"; label: string; icon: typeof BookOpen }>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#4682B4] shadow-xs hover:bg-[#EAF2F8]"
        >
          <ArrowLeft className="h-4 w-4" />
          Về lộ trình
        </Link>

        <button
          type="button"
          onClick={() => void handleCompleteUnit()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#4682B4] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#336691]"
        >
          <CheckCircle2 className="h-4 w-4 text-[#FFF1A6]" />
          Đánh dấu hoàn thành bài
        </button>
      </div>

      {saveBanner && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          {saveBanner}
        </div>
      )}

      {/* Unit Header Card */}
      <div className="brand-gradient rounded-2xl p-6 text-white shadow-md">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-full bg-[#FFF1A6] px-3 py-0.5 text-[#1E293B]">
            {unit.track === "worker_fast_track" ? "Đi làm cấp tốc" : "THPT 8+ (GDPT 2018)"}
          </span>
          <span className="rounded-full bg-white/20 px-3 py-0.5">
            Level {unit.level} {unit.cefr ? `· ${unit.cefr}` : ""}
          </span>
          {unit.targetScore && (
            <span className="rounded-full bg-white/20 px-3 py-0.5">Mục tiêu {unit.targetScore}đ</span>
          )}
        </div>
        <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">{unit.title}</h1>
        {unit.learningGoal && <p className="mt-2 max-w-3xl text-sm text-[#E6F1FA]">{unit.learningGoal}</p>}
      </div>

      {/* Interactive Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                isActive
                  ? "bg-[#4682B4] text-white shadow-sm"
                  : "text-slate-600 hover:bg-[#EAF2F8] hover:text-[#4682B4]"
              }`}
            >
              <Icon className={`h-4 w-4 ${isActive ? "text-[#FFF1A6]" : ""}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: VOCABULARY */}
      {activeTab === "vocab" && unit.vocabulary && (
        <div className="space-y-8">
          <div className="grid gap-4 md:grid-cols-2">
            {unit.vocabulary.map((card) => {
              const isDone = masteredVocabIds.includes(card.id);
              return (
                <div
                  key={card.id}
                  className={`rounded-2xl border p-5 shadow-xs transition ${
                    isDone ? "border-emerald-300 bg-emerald-50/40" : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xl font-extrabold text-[#1E293B]">{card.word}</span>
                        <span className="font-mono text-xs text-slate-500">{card.ipa}</span>
                        <span className="rounded bg-[#EAF2F8] px-2 py-0.5 text-[11px] font-bold text-[#4682B4]">
                          {card.pos}
                        </span>
                        <span className="rounded bg-[#FFF1A6] px-2 py-0.5 text-[11px] font-bold text-[#1E293B]">
                          {card.level}
                        </span>
                      </div>
                      <p className="mt-1.5 text-base font-bold text-[#336691]">{card.meaningVi}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => speakEnglish(card.word)}
                      title="Nghe phát âm từ"
                      className="rounded-xl bg-[#4682B4] p-2 text-white hover:bg-[#336691]"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>

                  {card.pastForm && (
                    <div className="mt-2 text-xs font-semibold text-slate-600">
                      Quá khứ (V2): <span className="rounded bg-[#FFF1A6] px-1.5 py-0.5">{card.pastForm}</span>
                    </div>
                  )}
                  {card.pastParticiple && (
                    <div className="mt-2 text-xs font-semibold text-slate-600">
                      Phân từ 2 (V3):{" "}
                      <span className="rounded bg-[#FFF1A6] px-1.5 py-0.5">{card.pastParticiple}</span>
                    </div>
                  )}
                  {card.wordFamily && card.wordFamily.length > 0 && (
                    <div className="mt-2 text-xs text-slate-600">
                      <strong>Gia đình từ:</strong> {card.wordFamily.join(" · ")}
                    </div>
                  )}

                  {card.collocations && card.collocations.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {card.collocations.map((col) => (
                        <span
                          key={col}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700"
                        >
                          {col}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 rounded-xl bg-[#F7FAFC] p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-[#1E293B]">{card.exampleEn}</span>
                      <button
                        type="button"
                        onClick={() => speakEnglish(card.exampleEn)}
                        className="shrink-0 text-[#4682B4] hover:underline"
                      >
                        🔊 Nghe câu
                      </button>
                    </div>
                    <p className="mt-1 text-slate-600">{card.exampleVi}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleMastered(card.id)}
                    className={`mt-3 w-full rounded-xl py-1.5 text-xs font-bold transition ${
                      isDone
                        ? "bg-emerald-600 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-[#FFF1A6] hover:text-[#1E293B]"
                    }`}
                  >
                    {isDone ? "✓ Đã thuộc từ này" : "Đánh dấu đã thuộc"}
                  </button>
                </div>
              );
            })}
          </div>

          {unit.vocabularyExercises && unit.vocabularyExercises.length > 0 && (
            <ExerciseEngine
              title="Bài tập thực hành Từ vựng (Ghi nhớ chủ động)"
              exercises={unit.vocabularyExercises}
              onResult={logAttempt("vocab")}
            />
          )}
        </div>
      )}

      {/* TAB 2: GRAMMAR */}
      {activeTab === "grammar" && unit.grammar && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#4682B4]" />
              <h2 className="text-xl font-extrabold text-[#1E293B]">{unit.grammar.title}</h2>
            </div>
            <p className="mt-2 rounded-xl bg-[#FFF1A6]/70 p-3.5 text-sm font-medium text-[#1E293B]">
              {unit.grammar.summary}
            </p>

            {/* Worker style tenses */}
            {unit.grammar.tenses && (
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {unit.grammar.tenses.map((t) => (
                  <div key={t.name} className="rounded-xl border border-[#4682B4]/25 bg-[#F7FAFC] p-4">
                    <h3 className="text-base font-bold text-[#4682B4]">{t.name}</h3>
                    <div className="mt-2 space-y-1 font-mono text-xs text-slate-700">
                      {Object.entries(t.formulas).map(([k, v]) => (
                        <div key={k} className="rounded bg-white px-2.5 py-1">
                          <strong>{k}:</strong> {v}
                        </div>
                      ))}
                    </div>
                    {t.signals && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {t.signals.map((sig) => (
                          <span key={sig} className="rounded bg-[#FFF1A6] px-2 py-0.5 text-[11px] font-bold">
                            {sig}
                          </span>
                        ))}
                      </div>
                    )}
                    {t.whenToUse && (
                      <div className="mt-3 space-y-2">
                        <div className="text-xs font-bold uppercase text-emerald-700">✓ Khi nào dùng:</div>
                        {t.whenToUse.map((w, i) => (
                          <div key={i} className="rounded-lg bg-white p-2.5 text-xs shadow-2xs">
                            <div className="font-semibold text-slate-800">{w.situation}</div>
                            <div className="mt-1 font-semibold text-[#4682B4]">{w.en}</div>
                            <div className="text-slate-600">{w.vi}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* THPT style rules */}
            {unit.grammar.whenToUse && (
              <div className="mt-5 grid gap-3 md:grid-cols-3">
                {unit.grammar.whenToUse.map((item, idx) => (
                  <div key={idx} className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs">
                    <div className="font-bold text-emerald-800">{item.type}</div>
                    <p className="mt-1 text-slate-700">{item.rule}</p>
                    <p className="mt-2 font-semibold text-[#4682B4]">{item.exampleEn}</p>
                    <p className="text-slate-600">{item.exampleVi}</p>
                  </div>
                ))}
              </div>
            )}

            {/* When NOT to use / Common Traps */}
            {unit.grammar.whenNotToUse && unit.grammar.whenNotToUse.length > 0 && (
              <div className="mt-5 space-y-3">
                <h3 className="text-sm font-extrabold uppercase tracking-wide text-rose-700">
                  ✗ Khi nào KHÔNG dùng &amp; Lỗi hay sai
                </h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {unit.grammar.whenNotToUse.map((trap, i) => (
                    <div key={i} className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 text-xs">
                      <div className="font-bold text-rose-900">{trap.rule}</div>
                      {trap.explanation && <p className="mt-1 text-slate-700">{trap.explanation}</p>}
                      <div className="mt-2 rounded bg-white p-2">
                        <div className="text-rose-700">❌ Sai: {trap.wrong}</div>
                        <div className="mt-0.5 font-semibold text-emerald-700">✅ Đúng: {trap.right}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {unit.grammar.exercises && unit.grammar.exercises.length > 0 && (
            <ExerciseEngine
              title="Bài tập Ngữ pháp (Trả lời sai sẽ điền lại & giải thích chi tiết)"
              exercises={unit.grammar.exercises}
              onResult={logAttempt("grammar")}
            />
          )}
        </div>
      )}

      {/* TAB 3: SPEAKING */}
      {activeTab === "speaking" && unit.speaking && (
        <SpeakingStudio
          dialogues={unit.speaking.dialogues}
          onMarkDone={() => void persistProgress({ speakingDone: true })}
        />
      )}

      {/* TAB 4: THPT EXAM PRACTICE */}
      {activeTab === "exam" && unit.examPractice && (
        <ExamPracticeView
          examPractice={unit.examPractice}
          onScoreChange={(score) => void persistProgress({ examScore: score })}
        />
      )}
    </div>
  );
}
