"use client";

import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Briefcase,
  Check,
  Clock,
  FileText,
  GraduationCap,
  Mic,
  Sparkles,
  Users,
  Volume2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { AnalyticsSummaryDto } from "@/core/interfaces/types";
import { useApp } from "../providers/AppContext";

interface WorkerUnitMeta {
  id: string;
  title: string;
  level: string;
  vocabCount: number;
  supportCount: number;
  grammar: string;
  speakingFocus: string;
}

interface WorkerStage {
  stage: number;
  name: string;
  goal: string;
  units: WorkerUnitMeta[];
}

interface ThptLevelMeta {
  level: number;
  name: string;
  cefr: string;
  gradeAlignment: string;
  focusGrammar: string[];
  focusExamTypes: string[];
  units: Array<{ id: string; title: string; vocabCount: number; supportCount: number; grammar?: string }>;
}

function formatStudyTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours}g ${mins}p`;
  return `${mins} phút`;
}

/** "Chặng 1: Phá băng (Tuần 1 - 3)" -> { title: "Phá băng", note: "Tuần 1 - 3" } */
function splitName(name: string): { title: string; note: string | null } {
  const withoutPrefix = name.replace(/^(Chặng|Level)\s+\d+:\s*/i, "");
  const match = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(withoutPrefix);
  return match ? { title: match[1], note: match[2] } : { title: withoutPrefix, note: null };
}

const FEATURES = [
  { icon: Check, text: "Chọn sai là có giải thích cho từng đáp án" },
  { icon: Mic, text: "Luyện nói, máy chấm khớp từng từ qua micro" },
  { icon: FileText, text: "Đủ 6 dạng bài của đề thi THPT 2025+" },
];

export function HomeDashboard({
  workerRoadmap,
  thptRoadmap,
}: {
  workerRoadmap: Record<string, unknown>;
  thptRoadmap: Record<string, unknown>;
}) {
  const [selectedTrack, setSelectedTrack] = useState<"worker" | "thpt">("worker");
  const [summary, setSummary] = useState<AnalyticsSummaryDto | null>(null);
  const { user } = useApp();
  const isAdmin = user?.role === "ADMIN";

  useEffect(() => {
    if (!isAdmin) return;
    fetch("/api/v1/analytics/summary?days=7", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { data?: AnalyticsSummaryDto } | null) => {
        if (json?.data) setSummary(json.data);
      })
      .catch(() => {});
  }, [isAdmin]);

  const stages = (workerRoadmap.stages as WorkerStage[] | undefined) ?? [];
  const levels = (thptRoadmap.levels as ThptLevelMeta[] | undefined) ?? [];
  const unitCount = stages.reduce((sum, s) => sum + s.units.length, 0);
  const thptUnitCount = levels.reduce((sum, lv) => sum + lv.units.length, 0);
  const allUnits = [...stages, ...levels].flatMap((g) => g.units);
  const wordCount = allUnits.reduce((sum, u) => sum + u.vocabCount, 0);
  const supportCount = allUnits.reduce((sum, u) => sum + u.supportCount, 0);

  const trackTabs = [
    { id: "worker" as const, label: "Đi làm cấp tốc", count: `${unitCount} bài`, icon: Briefcase },
    { id: "thpt" as const, label: "THPT 8+", count: `${thptUnitCount} bài`, icon: GraduationCap },
  ];

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* HERO */}
      <section className="grid items-center gap-10 pt-4 sm:pt-8 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <span className="chip chip-sun">
            <Sparkles className="h-3.5 w-3.5" />
            Học ngay trên trình duyệt, không cần cài đặt
          </span>

          <h1 className="mt-5 text-4xl leading-[1.08] font-extrabold tracking-tight text-ink sm:text-5xl lg:text-6xl">
            Học tiếng Anh <span className="hl">đúng trọng tâm</span>
          </h1>
          <p className="mt-3 text-xl font-semibold text-slate-600 sm:text-2xl">
            cho người đi làm và học sinh ôn thi THPT.
          </p>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
            {unitCount + thptUnitCount} bài với {wordCount} từ vựng chính và {supportCount.toLocaleString("vi-VN")} từ cần biết để hiểu mọi câu
            trong bài. Mỗi bài có một điểm ngữ pháp, bài tập có giải thích và hội thoại để luyện nói.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/learn/worker_fast_track/worker-u01" className="btn btn-primary px-6 py-3">
              Bắt đầu Bài 1 cho người đi làm
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/learn/thpt_8plus/thpt-lv4-u01" className="btn btn-ghost px-6 py-3">
              <GraduationCap className="h-4 w-4" />
              Làm đề thi thử 40 câu
            </Link>
          </div>

          <ul className="mt-8 space-y-2.5">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm font-medium text-slate-700">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-brand-600 shadow-card">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        {/* Thẻ học minh họa */}
        <div aria-hidden className="relative mx-auto hidden h-[380px] w-full max-w-sm md:block">
          <div className="absolute top-2 right-0 w-[86%] rotate-3 rounded-3xl bg-sun-200 p-6 shadow-card">
            <div className="text-[11px] font-bold tracking-[0.14em] text-ink/60 uppercase">Bài tập</div>
            <p className="mt-2 text-base font-bold text-ink">Hold on, I ______ the file right now.</p>
            <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
              <span className="rounded-full bg-white/60 px-3 py-1 text-ink/60 line-through">send</span>
              <span className="flex items-center gap-1 rounded-full bg-ink px-3 py-1 text-white">
                <Check className="h-3.5 w-3.5 text-sun-300" />
                am sending
              </span>
            </div>
          </div>

          <div className="card absolute bottom-0 left-0 w-[88%] -rotate-2 p-6 shadow-pop">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-3xl font-extrabold tracking-tight text-ink">deadline</div>
                <div className="ipa mt-0.5">/ˈded.laɪn/</div>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-white">
                <Volume2 className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 flex gap-1.5">
              <span className="chip chip-muted">noun</span>
              <span className="chip chip-sun">A2</span>
            </div>
            <p className="mt-3 text-base font-bold text-brand-700">hạn chót nộp việc</p>
            <p className="mt-3 border-l-2 border-slate-200 pl-3 text-sm text-slate-600">
              We must meet the Friday <span className="hl font-semibold text-ink">deadline</span>.
            </p>
          </div>
        </div>
      </section>

      {/* SỐ LIỆU HỆ THỐNG (chỉ admin) */}
      {isAdmin && (
        <section className="card flex flex-wrap items-center justify-between gap-x-8 gap-y-4 p-5 sm:p-6">
          <div>
            <div className="eyebrow">Dành cho quản trị viên</div>
            <div className="mt-1 text-lg font-bold text-ink">Thống kê 7 ngày gần đây</div>
          </div>
          <dl className="flex flex-wrap gap-x-8 gap-y-3">
            {[
              { icon: BarChart3, label: "Lượt truy cập", value: summary ? String(summary.totalVisits) : "—" },
              { icon: Users, label: "Người dùng", value: summary ? String(summary.uniqueVisitors) : "—" },
              {
                icon: Clock,
                label: "Thời gian học",
                value: summary ? formatStudyTime(summary.totalStudySeconds) : "—",
              },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label}>
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <Icon className="h-3.5 w-3.5 text-brand-600" />
                  {label}
                </dt>
                <dd className="mt-0.5 text-2xl font-extrabold text-ink tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <Link href="/analytics" className="btn btn-ghost btn-sm">
            Xem chi tiết
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      )}

      {/* LỘ TRÌNH */}
      <section className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="eyebrow">Lộ trình</div>
            <h2 className="mt-1 text-3xl font-extrabold text-ink">Chọn lộ trình của bạn</h2>
            <p className="mt-1 text-sm text-slate-600">
              {selectedTrack === "worker"
                ? "Dành cho người mất gốc cần nghe, nói và đọc hiểu để dùng ngay trong công việc."
                : "Bám sát cấu trúc đề tốt nghiệp THPT 2025+ theo chương trình GDPT 2018."}
            </p>
          </div>

          <div role="tablist" className="inline-flex rounded-full border border-slate-200 bg-white p-1 shadow-card">
            {trackTabs.map(({ id, label, count, icon: Icon }) => {
              const active = selectedTrack === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedTrack(id)}
                  className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition ${
                    active ? "bg-ink text-white" : "text-slate-600 hover:text-ink"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-sun-300" : ""}`} />
                  {label}
                  <span className={`hidden text-xs font-semibold sm:inline ${active ? "text-white/60" : "text-slate-400"}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ĐI LÀM: CÁC CHẶNG */}
        {selectedTrack === "worker" && (
          <div className="space-y-10">
            {stages.map((stage) => {
              const { title, note } = splitName(stage.name);
              return (
                <div key={stage.stage} className="grid gap-5 lg:grid-cols-[240px_1fr] lg:gap-8">
                  <div className="lg:sticky lg:top-24 lg:self-start">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-lg font-extrabold text-sun-300">
                        {stage.stage}
                      </span>
                      <div>
                        <div className="eyebrow">Chặng {stage.stage}</div>
                        {note && <div className="text-xs font-semibold text-slate-500">{note}</div>}
                      </div>
                    </div>
                    <h3 className="mt-3 text-xl font-extrabold text-ink">{title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{stage.goal}</p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {stage.units.map((u) => (
                      <Link
                        key={u.id}
                        href={`/learn/worker_fast_track/${u.id}`}
                        className="card group flex flex-col p-5 transition hover:-translate-y-0.5 hover:border-ink hover:shadow-pop"
                      >
                        <div className="flex items-center justify-between">
                          <span className="eyebrow">Bài {Number(u.id.slice(-2))}</span>
                          <span className="chip chip-sun">{u.level}</span>
                        </div>
                        <h4 className="mt-2 text-lg leading-snug font-bold text-ink">{u.title}</h4>

                        <dl className="mt-4 space-y-2 text-sm text-slate-600">
                          <div className="flex gap-2.5">
                            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                            <dd>{u.grammar}</dd>
                          </div>
                          <div className="flex gap-2.5">
                            <Mic className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                            <dd>{u.speakingFocus}</dd>
                          </div>
                        </dl>

                        <div className="mt-auto flex items-center justify-between pt-5 text-sm font-bold">
                          <span className="flex items-center gap-1.5 text-slate-500">
                            <BookOpen className="h-4 w-4" />
                            {u.vocabCount} từ chính, {u.supportCount} từ cần biết
                          </span>
                          <span className="flex items-center gap-1 text-brand-700">
                            Vào học
                            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* THPT: CÁC LEVEL */}
        {selectedTrack === "thpt" && (
          <div className="grid gap-5 md:grid-cols-2">
            {levels.map((lv) => {
              const { title, note } = splitName(lv.name);
              const isMock = lv.focusExamTypes.includes("full_mock_exam_40q");
              return (
                <article
                  key={lv.level}
                  className={`flex flex-col rounded-3xl border p-6 shadow-card ${
                    isMock ? "border-ink bg-ink text-white" : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`text-5xl leading-none font-extrabold tracking-tight ${
                        isMock ? "text-sun-300" : "text-brand-600"
                      }`}
                    >
                      {String(lv.level).padStart(2, "0")}
                    </span>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {isMock && <span className="chip chip-sun">Đề thi thử</span>}
                      <span className={`chip ${isMock ? "bg-white/15 text-white" : "chip-muted"}`}>{lv.cefr}</span>
                    </div>
                  </div>

                  <h3 className={`mt-4 text-xl leading-snug font-extrabold ${isMock ? "text-white" : "text-ink"}`}>
                    {title}
                  </h3>
                  {note && (
                    <div className={`mt-1 text-sm font-bold ${isMock ? "text-sun-300" : "text-brand-700"}`}>
                      {note}
                    </div>
                  )}
                  <p className={`mt-2 text-sm leading-relaxed ${isMock ? "text-white/70" : "text-slate-600"}`}>
                    {lv.gradeAlignment}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {lv.focusGrammar.map((g) => (
                      <span
                        key={g}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          isMock ? "bg-white/10 text-white/85" : "bg-brand-50 text-brand-700"
                        }`}
                      >
                        {g}
                      </span>
                    ))}
                  </div>

                  <ul className="mt-auto space-y-2 pt-6">
                    {lv.units.map((u, index) => (
                      <li key={u.id}>
                        <Link
                          href={`/learn/thpt_8plus/${u.id}`}
                          className={`group flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition ${
                            isMock
                              ? "border-white/20 hover:border-sun-300 hover:bg-white/10"
                              : "border-slate-200 hover:border-ink hover:bg-slate-50"
                          }`}
                        >
                          <span className="min-w-0">
                            <span className={`block text-sm font-bold ${isMock ? "text-white" : "text-ink"}`}>
                              {isMock ? u.title : `Bài ${index + 1}: ${u.title}`}
                            </span>
                            <span className={`mt-0.5 block text-xs ${isMock ? "text-white/70" : "text-slate-500"}`}>
                              {[
                                u.vocabCount > 0 && `${u.vocabCount} từ chính`,
                                `${u.supportCount} từ cần biết`,
                                u.grammar,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </span>
                          <ArrowRight
                            className={`h-4 w-4 shrink-0 transition group-hover:translate-x-1 ${
                              isMock ? "text-sun-300" : "text-brand-700"
                            }`}
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
