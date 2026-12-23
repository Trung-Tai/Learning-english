"use client";

import { ArrowRight, BarChart3, Briefcase, CheckCircle2, Clock, GraduationCap, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { AnalyticsSummaryDto } from "@/core/interfaces/types";
import { useApp } from "../providers/AppContext";

interface WorkerUnitMeta {
  id: string;
  title: string;
  level: string;
  vocabCount: number;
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
}

function formatStudyTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours}g ${mins}p`;
  return `${mins} phút`;
}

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

  return (
    <div className="space-y-8">
      {/* HERO SECTION */}
      <section className="brand-gradient relative overflow-hidden rounded-3xl p-6 text-white shadow-lg sm:p-10">
        <div className="relative z-10 grid items-center gap-6 lg:grid-cols-3">
          <div className={`space-y-4 ${isAdmin ? "lg:col-span-2" : "lg:col-span-3"}`}>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF1A6] px-3.5 py-1 text-xs font-extrabold text-[#1E293B]">
              <ShieldCheck className="h-4 w-4 text-[#4682B4]" />
              Lộ trình thực chiến · Lưu tiến độ PostgreSQL · JWT &amp; OAuth 2.0
            </div>
            <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">
              Học Tiếng Anh Đúng Trọng Tâm:
              <span className="mt-1 block text-[#FFF1A6]">Đi Làm Cấp Tốc &amp; Ôn Thi THPT 8+</span>
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#E6F1FA] sm:text-base">
              Chọn sai là điền lại câu đúng kèm giải thích chi tiết từng đáp án nhiễu. Luyện nói chấm khớp từng từ bằng Micro ngay trên trình duyệt, hoặc cày 6 dạng đề GDPT 2018 có soi dẫn chứng.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/learn/worker_fast_track/worker-u01"
                className="inline-flex items-center gap-2 rounded-xl bg-[#FFF1A6] px-5 py-3 text-sm font-extrabold text-[#1E293B] shadow-sm transition hover:bg-[#f2dc6b]"
              >
                <Briefcase className="h-4 w-4 text-[#4682B4]" />
                Vào học ngay: Đi làm Unit 1
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/learn/thpt_8plus/thpt-lv3-u01"
                className="inline-flex items-center gap-2 rounded-xl border border-white/40 bg-white/15 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/25"
              >
                <GraduationCap className="h-4 w-4 text-[#FFF1A6]" />
                Luyện đề THPT 8+
              </Link>
            </div>
          </div>

          {/* LIVE TELEMETRY MINI-PANEL (chỉ admin) */}
          {isAdmin && (
            <div className="rounded-2xl border border-white/25 bg-white/10 p-5 backdrop-blur-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#FFF1A6]">
                  Thống kê hệ thống
                </span>
                <Link href="/analytics" className="text-xs font-semibold text-white underline hover:text-[#FFF1A6]">
                  Chi tiết →
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-white/15 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#E6F1FA]">
                    <BarChart3 className="h-3.5 w-3.5 text-[#FFF1A6]" />
                    Lượt truy cập
                  </div>
                  <div className="mt-1 text-2xl font-extrabold">{summary ? summary.totalVisits : "—"}</div>
                </div>
                <div className="rounded-xl bg-white/15 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#E6F1FA]">
                    <Users className="h-3.5 w-3.5 text-[#FFF1A6]" />
                    Người dùng
                  </div>
                  <div className="mt-1 text-2xl font-extrabold">{summary ? summary.uniqueVisitors : "—"}</div>
                </div>
                <div className="col-span-2 rounded-xl bg-[#FFF1A6] p-3 text-[#1E293B]">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#4682B4]" />
                      Tổng thời gian học đã ghi nhận
                    </span>
                    <span className="text-base font-extrabold text-[#336691]">
                      {summary ? formatStudyTime(summary.totalStudySeconds) : "Đang kết nối DB..."}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* TRACK SWITCHER */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold text-[#1E293B]">Chọn lộ trình học của bạn</h2>
            <p className="text-sm text-slate-600">Toàn bộ bài học đã được lọc sẵn theo đúng trình độ mục tiêu.</p>
          </div>

          <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
            <button
              type="button"
              onClick={() => setSelectedTrack("worker")}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
                selectedTrack === "worker"
                  ? "bg-[#4682B4] text-white shadow-sm"
                  : "text-slate-600 hover:bg-[#EAF2F8]"
              }`}
            >
              <Briefcase className={`h-4 w-4 ${selectedTrack === "worker" ? "text-[#FFF1A6]" : ""}`} />
              Đi làm cấp tốc (8 Units)
            </button>
            <button
              type="button"
              onClick={() => setSelectedTrack("thpt")}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
                selectedTrack === "thpt"
                  ? "bg-[#4682B4] text-white shadow-sm"
                  : "text-slate-600 hover:bg-[#EAF2F8]"
              }`}
            >
              <GraduationCap className={`h-4 w-4 ${selectedTrack === "thpt" ? "text-[#FFF1A6]" : ""}`} />
              Học sinh THPT 8+ (4 Levels)
            </button>
          </div>
        </div>

        {/* TRACK 1: WORKER STAGES */}
        {selectedTrack === "worker" && (
          <div className="space-y-6">
            {stages.map((stage) => (
              <div key={stage.stage} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="rounded-md bg-[#FFF1A6] px-2.5 py-0.5 text-xs font-extrabold text-[#1E293B]">
                      Chặng {stage.stage}
                    </span>
                    <h3 className="mt-1 text-lg font-bold text-[#1E293B]">{stage.name}</h3>
                    <p className="text-xs text-slate-600">{stage.goal}</p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {stage.units.map((u) => (
                    <Link
                      key={u.id}
                      href={`/learn/worker_fast_track/${u.id}`}
                      className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#F7FAFC] p-4 transition hover:border-[#4682B4] hover:bg-white hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="rounded-md bg-[#4682B4] px-2 py-0.5 text-[11px] font-bold text-white">
                            {u.level}
                          </span>
                          <span className="text-xs font-semibold text-slate-500">{u.vocabCount} từ vựng</span>
                        </div>
                        <h4 className="mt-2.5 text-base font-bold text-[#1E293B] group-hover:text-[#4682B4]">
                          {u.title}
                        </h4>
                        <p className="mt-1.5 text-xs text-slate-600">
                          <strong>Ngữ pháp:</strong> {u.grammar}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          <strong>Luyện nói:</strong> {u.speakingFocus}
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3 text-xs font-bold text-[#4682B4]">
                        <span>Vào học bài này</span>
                        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TRACK 2: THPT 8+ LEVELS */}
        {selectedTrack === "thpt" && (
          <div className="grid gap-5 md:grid-cols-2">
            {levels.map((lv) => (
              <Link
                key={lv.level}
                href={`/learn/thpt_8plus/thpt-lv${lv.level}`}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-[#4682B4] hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[#FFF1A6] px-3 py-1 text-xs font-extrabold text-[#1E293B]">
                      Level {lv.level} · {lv.cefr}
                    </span>
                    <CheckCircle2 className="h-5 w-5 text-[#4682B4]" />
                  </div>
                  <h3 className="mt-3 text-lg font-extrabold text-[#1E293B] group-hover:text-[#4682B4]">
                    {lv.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">{lv.gradeAlignment}</p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {lv.focusGrammar.map((g) => (
                      <span
                        key={g}
                        className="rounded-md bg-[#EAF2F8] px-2.5 py-1 text-[11px] font-semibold text-[#336691]"
                      >
                        {g}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-sm font-bold text-[#4682B4]">
                  <span>Mở bài &amp; Luyện đề chuẩn 2025+</span>
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
