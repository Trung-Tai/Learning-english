"use client";

import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  MessageSquare,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ProgressDto } from "@/core/interfaces/types";
import { apiFetch } from "@/lib/apiFetch";
import { useApp } from "../providers/AppContext";
import { ExamPracticeView, type ExamPracticeData } from "./ExamPracticeView";
import { ExerciseEngine, type ExerciseItem } from "./ExerciseEngine";
import { SpeakingStudio } from "./SpeakingStudio";
import { type LessonSection, type SupportWord, SupportWords } from "./SupportWords";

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
  supportVocabulary?: SupportWord[];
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

/** Nhãn tiếng Việt cho các khóa công thức trong dữ liệu bài học. */
const FORMULA_LABELS: Record<string, string> = {
  positive: "Khẳng định",
  negative: "Phủ định",
  question: "Câu hỏi",
  pattern: "Công thức",
  at: "At",
  on: "On",
  in: "In",
  politeRequest: "Nhờ vả lịch sự",
  veryPolite: "Rất lịch sự",
  askPermission: "Xin phép",
  obligation: "Bắt buộc",
  haveTo: "Have to",
  must: "Must",
  reason: "Nguyên nhân – kết quả",
  contrast: "Tương phản",
  present: "Hiện tại",
  past: "Quá khứ",
  continuous: "Đang diễn ra",
  future: "Tương lai",
  that: "Dùng 'that'",
  note: "Lưu ý",
};

export function UnitWorkspace({ unit }: { unit: UnitPayload }) {
  const { user, speakEnglish, setActiveStudyContext } = useApp();
  const userId = user?.id;

  const hasVocab = Boolean(unit.vocabulary && unit.vocabulary.length > 0);
  const hasGrammar = Boolean(unit.grammar);
  const hasSpeaking = Boolean(unit.speaking?.dialogues?.length);
  const hasExam = Boolean(unit.examPractice);

  const defaultTab = hasVocab ? "vocab" : hasGrammar ? "grammar" : hasExam ? "exam" : "speaking";
  const [activeTab, setActiveTab] = useState<"vocab" | "grammar" | "speaking" | "exam">(defaultTab);
  const [masteredVocabIds, setMasteredVocabIds] = useState<string[]>([]);
  const [masteredStatus, setMasteredStatus] = useState<"loading" | "ready" | "error">("loading");
  const masteredRef = useRef<string[]>([]);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [saveBanner, setSaveBanner] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setActiveStudyContext({ track: unit.track, unitId: unit.unitId });
    return () => setActiveStudyContext({ track: null, unitId: null });
  }, [unit.track, unit.unitId, setActiveStudyContext]);

  // Nạp các từ đã thuộc từ lần học trước. Trước khi nạp xong thì chưa cho đánh dấu,
  // vì mỗi lần lưu gửi cả danh sách và sẽ ghi đè mất dữ liệu cũ.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await apiFetch(`/api/v1/progress?track=${unit.track}`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { data?: { progress?: ProgressDto[] } };
        if (cancelled) return;
        const saved = json.data?.progress?.find((p) => p.unitId === unit.unitId)?.masteredVocabIds ?? [];
        const known = new Set(unit.vocabulary?.map((card) => card.id));
        masteredRef.current = saved.filter((id) => known.has(id));
        setMasteredVocabIds(masteredRef.current);
        setMasteredStatus("ready");
      } catch {
        if (!cancelled) setMasteredStatus("error");
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [userId, unit.track, unit.unitId, unit.vocabulary]);

  const persistProgress = async (patch: Record<string, unknown>): Promise<boolean> => {
    if (!user) return false;
    try {
      const res = await apiFetch(`/api/v1/progress/${encodeURIComponent(unit.unitId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ track: unit.track, ...patch }),
        keepalive: true,
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  const logAttempt = (section: "vocab" | "grammar" | "exam") => {
    return (questionId: string, isCorrect: boolean, selectedAnswer: string) => {
      if (!user) return;
      apiFetch("/api/v1/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
    const current = masteredRef.current;
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    masteredRef.current = next;
    setMasteredVocabIds(next);

    // Lưu lần lượt để khi bấm nhanh nhiều từ, lần lưu cũ không ghi đè lần lưu mới.
    saveQueueRef.current = saveQueueRef.current.then(async () => {
      if (masteredRef.current !== next) return; // đã có lần bấm mới hơn, lần đó sẽ lưu cả danh sách
      const ok = await persistProgress({ masteredVocabIds: next });
      if (ok) setSaveBanner((banner) => (banner?.ok === false ? null : banner));
      else setSaveBanner({ ok: false, text: "Chưa lưu được từ vừa đánh dấu. Hãy kiểm tra mạng rồi thử lại." });
    });
  };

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

            <div className="grid gap-4 md:grid-cols-2">
              {unit.vocabulary.map((card) => {
                const isDone = masteredVocabIds.includes(card.id);
                return (
                  <article
                    key={card.id}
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
                        onClick={() => toggleMastered(card.id)}
                        disabled={masteredStatus !== "ready"}
                        aria-pressed={isDone}
                        className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                          isDone
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : "border border-slate-300 text-slate-600 hover:border-ink hover:text-ink"
                        }`}
                      >
                        {isDone && <Check className="h-3.5 w-3.5" />}
                        {isDone ? "Đã thuộc từ này" : "Đánh dấu đã thuộc"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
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

          <section className="card p-5 sm:p-8">
            <div className="eyebrow">Ngữ pháp</div>
            <h2 className="mt-1 text-2xl font-extrabold text-ink">{unit.grammar.title}</h2>
            <p className="mt-4 rounded-2xl border-l-4 border-sun-400 bg-sun-50 p-4 text-sm leading-relaxed font-medium text-ink sm:text-base">
              {unit.grammar.summary}
            </p>

            {/* Công thức (track Đi làm) */}
            {unit.grammar.tenses && (
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {unit.grammar.tenses.map((t) => (
                  <div key={t.name} className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                    <h3 className="text-base font-extrabold text-ink">{t.name}</h3>
                    <dl className="mt-3 space-y-1.5">
                      {Object.entries(t.formulas).map(([k, v]) => (
                        <div key={k} className="rounded-xl bg-white px-3.5 py-2.5">
                          <dt className="text-[11px] font-bold tracking-wide text-brand-600 uppercase">
                            {FORMULA_LABELS[k] ?? k}
                          </dt>
                          <dd className="mt-0.5 text-sm font-medium text-slate-800">{v}</dd>
                        </div>
                      ))}
                    </dl>
                    {t.signals && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {t.signals.map((sig) => (
                          <span key={sig} className="chip chip-sun">
                            {sig}
                          </span>
                        ))}
                      </div>
                    )}
                    {t.whenToUse && (
                      <div className="mt-4 space-y-2">
                        <div className="text-xs font-bold tracking-wide text-emerald-700 uppercase">
                          Khi nào dùng
                        </div>
                        {t.whenToUse.map((w, i) => (
                          <div key={i} className="rounded-xl bg-white p-3.5 text-sm">
                            <div className="font-semibold text-slate-700">{w.situation}</div>
                            <div className="mt-1 font-bold text-brand-700">{w.en}</div>
                            <div className="text-slate-600">{w.vi}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Quy tắc (track THPT) */}
            {unit.grammar.whenToUse && (
              <div className="mt-6 grid gap-3 md:grid-cols-3">
                {unit.grammar.whenToUse.map((item, idx) => (
                  <div key={idx} className="rounded-2xl bg-brand-50 p-4 text-sm">
                    <div className="font-extrabold text-ink">{item.type}</div>
                    <p className="mt-1.5 leading-relaxed text-slate-700">{item.rule}</p>
                    <p className="mt-3 font-bold text-brand-700">{item.exampleEn}</p>
                    <p className="text-slate-600">{item.exampleVi}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Lỗi hay sai */}
            {unit.grammar.whenNotToUse && unit.grammar.whenNotToUse.length > 0 && (
              <div className="mt-8">
                <h3 className="text-xs font-bold tracking-[0.14em] text-rose-700 uppercase">
                  Khi nào không dùng &amp; lỗi hay sai
                </h3>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {unit.grammar.whenNotToUse.map((trap, i) => (
                    <div key={i} className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 text-sm">
                      <div className="font-bold text-ink">{trap.rule}</div>
                      {trap.explanation && <p className="mt-1.5 leading-relaxed text-slate-700">{trap.explanation}</p>}
                      <div className="mt-3 space-y-1.5 rounded-xl bg-white p-3">
                        <div className="flex gap-2 text-rose-700">
                          <X className="mt-0.5 h-4 w-4 shrink-0" />
                          <span className="line-through decoration-rose-300">{trap.wrong}</span>
                        </div>
                        <div className="flex gap-2 font-semibold text-emerald-700">
                          <Check className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{trap.right}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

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
  );
}
