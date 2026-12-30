"use client";

import { ArrowRight, Briefcase, Check, ChevronDown, Clock, GraduationCap, Keyboard } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { PlanDay, PlanUnit, StudyPlan } from "@/core/interfaces/lesson";
import type { ProgressDto, TrackId } from "@/core/interfaces/types";
import { apiFetch } from "@/lib/apiFetch";
import { readPreferredTrack, savePreferredTrack } from "@/lib/preferredTrack";
import { useApp } from "../providers/AppContext";

const TRACKS = [
  { id: "worker_fast_track" as const, label: "Đi làm", icon: Briefcase },
  { id: "thpt_8plus" as const, label: "Thi THPT", icon: GraduationCap },
];

export function HomeDashboard({ plans }: { plans: Record<TrackId, StudyPlan> }) {
  const { user } = useApp();
  const userId = user?.id;
  const [track, setTrack] = useState<TrackId>("worker_fast_track");
  const [progress, setProgress] = useState<ProgressDto[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  // undefined: chưa bấm gì, tự mở chặng và bài đang học. null: người học đã đóng hết.
  const [openStage, setOpenStage] = useState<number | null | undefined>(undefined);
  const [openUnit, setOpenUnit] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const saved = readPreferredTrack();
    if (saved) setTrack(saved);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await apiFetch("/api/v1/progress", { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { data?: { progress?: ProgressDto[] } };
        if (!cancelled) setProgress(json.data?.progress ?? []);
      } catch {
        if (!cancelled) setLoadError(true);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const plan = plans[track];

  const { done, doneToday, next } = useMemo(() => {
    const doneSet = new Set<number>();
    let latestToday: number | null = null;
    let nextDay: { day: PlanDay; unit: PlanUnit; stageNumber: number } | null = null;
    const today = new Date().toDateString();

    for (const stage of plan.stages) {
      for (const unit of stage.units) {
        const saved = progress?.find((p) => p.unitId === unit.id);
        for (const day of unit.days) {
          const record = saved?.completedDays.find((d) => d.key === day.key);
          if (record || saved?.completedAt) {
            doneSet.add(day.number);
            if (record && new Date(record.at).toDateString() === today) latestToday = day.number;
          } else {
            nextDay ??= { day, unit, stageNumber: stage.number };
          }
        }
      }
    }
    return { done: doneSet, doneToday: latestToday, next: nextDay };
  }, [plan, progress]);

  const chooseTrack = (id: TrackId) => {
    setTrack(id);
    savePreferredTrack(id);
    setOpenStage(undefined);
    setOpenUnit(undefined);
  };

  const ready = progress !== null;
  const masteredCount =
    progress?.filter((p) => p.track === track).reduce((sum, p) => sum + p.masteredVocabIds.length, 0) ?? 0;
  const shownStage = openStage === undefined ? (next?.stageNumber ?? null) : openStage;
  const shownUnit = openUnit === undefined ? (next?.unit.id ?? null) : openUnit;
  const percent = Math.round((done.size / plan.totalDays) * 100);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">{user ? `Chào ${user.name}` : "Chào bạn"}</h1>
        <div role="group" aria-label="Chọn lộ trình" className="inline-flex rounded-full border border-slate-200 bg-white p-1">
          {TRACKS.map(({ id, label, icon: Icon }) => {
            const active = track === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => chooseTrack(id)}
                className={`flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition ${
                  active ? "bg-ink text-white" : "text-slate-600 hover:text-ink"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-sun-300" : ""}`} />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {loadError && (
        <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          Chưa tải được tiến độ của bạn. Hãy tải lại trang.
        </p>
      )}

      {/* VIỆC CỦA HÔM NAY */}
      <section aria-busy={!ready && !loadError} className="rounded-3xl bg-ink p-6 text-white shadow-pop sm:p-8">
        {!ready ? (
          <p className="py-12 text-center text-sm text-white/70">
            {loadError ? "Bạn vẫn có thể chọn ngày học ở lộ trình bên dưới." : "Đang tìm ngày học của bạn..."}
          </p>
        ) : next ? (
          <>
            <p className="text-sm font-bold text-sun-300">
              {doneToday ? `Hôm nay đã xong ngày ${doneToday}. Tiếp theo là` : "Hôm nay học"}
            </p>
            <h2 className="mt-1 text-3xl leading-tight font-extrabold sm:text-4xl">
              Ngày {next.day.number}: {next.day.title}
            </h2>
            <p className="mt-2 text-sm text-white/75">{next.unit.title}</p>

            <ol className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
              {next.day.steps.map((step, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 text-xs">{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Link href={`/learn/${track}/day/${next.day.number}`} className="btn btn-sun px-6 py-3">
                {doneToday ? "Học tiếp" : "Bắt đầu học"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <span className="flex items-center gap-1.5 text-sm text-white/75">
                <Clock className="h-4 w-4" />
                Khoảng {next.day.minutes} phút
              </span>
            </div>
          </>
        ) : (
          <div className="py-6 text-center">
            <h2 className="text-2xl font-extrabold">Bạn đã học hết {plan.totalDays} ngày!</h2>
            <p className="mt-2 text-sm text-white/75">Mở lại ngày bất kỳ bên dưới để ôn.</p>
          </div>
        )}

        {ready && (
          <div className="mt-7 border-t border-white/15 pt-4">
            <div className="flex justify-between text-xs font-semibold text-white/75 tabular-nums">
              <span>
                Đã học {done.size}/{plan.totalDays} ngày
              </span>
              <span>{percent}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-sun-300 transition-all" style={{ width: `${percent}%` }} />
            </div>
          </div>
        )}
      </section>

      {masteredCount > 0 && (
        <section className="card flex flex-wrap items-center gap-x-4 gap-y-3 p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sun-300 text-ink">
            <Keyboard className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1 basis-48">
            <h2 className="font-extrabold text-ink">Ôn từ đã thuộc</h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Tự gõ lại từ để nhớ lâu. Bạn đã thuộc {masteredCount} từ.
            </p>
          </div>
          <Link href={`/learn/${track}/review`} className="btn btn-ghost">
            Ôn {Math.min(masteredCount, 10)} từ
          </Link>
        </section>
      )}

      {/* LỘ TRÌNH */}
      <section>
        <h2 className="text-xl font-extrabold text-ink">Lộ trình {plan.totalDays} ngày</h2>
        <div className="mt-4 space-y-3">
          {plan.stages.map((stage) => {
            const days = stage.units.flatMap((u) => u.days);
            const doneCount = days.filter((d) => done.has(d.number)).length;
            const isOpen = shownStage === stage.number;
            const isFinished = doneCount === days.length;
            return (
              <div key={stage.number} className="card overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenStage(isOpen ? null : stage.number)}
                  className="flex w-full cursor-pointer items-center gap-4 p-4 text-left sm:p-5"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold ${
                      isFinished ? "bg-emerald-600 text-white" : isOpen ? "bg-ink text-sun-300" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {isFinished ? <Check className="h-5 w-5" /> : stage.number}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold text-ink">{stage.title}</span>
                    <span className="mt-0.5 block text-xs font-semibold text-slate-500">
                      Ngày {days[0].number} – {days[days.length - 1].number}
                      {stage.note ? ` · ${stage.note}` : ""}
                    </span>
                  </span>
                  {doneCount > 0 && !isFinished && (
                    <span className="text-xs font-bold text-slate-500 tabular-nums">
                      {doneCount}/{days.length}
                    </span>
                  )}
                  <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition ${isOpen ? "rotate-180" : ""}`} />
                </button>

                {isOpen && (
                  <ul className="border-t border-slate-200">
                    {stage.units.map((unit) => (
                      <UnitRow
                        key={unit.id}
                        unit={unit}
                        track={track}
                        done={done}
                        nextDay={next?.day.number ?? null}
                        isOpen={shownUnit === unit.id}
                        onToggle={() => setOpenUnit(shownUnit === unit.id ? null : unit.id)}
                      />
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function UnitRow({
  unit,
  track,
  done,
  nextDay,
  isOpen,
  onToggle,
}: {
  unit: PlanUnit;
  track: TrackId;
  done: Set<number>;
  nextDay: number | null;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const doneCount = unit.days.filter((d) => done.has(d.number)).length;
  return (
    <li className="border-b border-slate-200 last:border-b-0">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left hover:bg-slate-50 sm:px-5"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-ink">{unit.title}</span>
          <span className="mt-0.5 block text-xs text-slate-500">
            {unit.days.length} ngày
            {doneCount > 0 ? `, đã học ${doneCount}` : ""}
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="px-2 pb-3 sm:px-3">
          <ol>
            {unit.days.map((day) => {
              const isDone = done.has(day.number);
              const isNext = day.number === nextDay;
              return (
                <li key={day.key}>
                  <Link
                    href={`/learn/${track}/day/${day.number}`}
                    className={`flex items-center gap-3 rounded-2xl px-2 py-2.5 text-sm transition ${
                      isNext ? "bg-sun-100" : "hover:bg-slate-100"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tabular-nums ${
                        isDone
                          ? "bg-emerald-600 text-white"
                          : isNext
                            ? "bg-ink text-sun-300"
                            : "border border-slate-300 text-slate-600"
                      }`}
                    >
                      {isDone ? <Check className="h-4 w-4" /> : day.number}
                    </span>
                    <span className={`min-w-0 flex-1 ${isDone ? "text-slate-500" : "font-semibold text-ink"}`}>
                      <span className="sr-only">Ngày {day.number}: </span>
                      {day.title}
                      {isDone && <span className="sr-only"> (đã học)</span>}
                      {day.summary && (
                        <span className="mt-0.5 block truncate text-xs font-normal text-slate-500">{day.summary}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">{day.minutes} phút</span>
                  </Link>
                </li>
              );
            })}
          </ol>
          <Link
            href={`/learn/${track}/${unit.id}`}
            className="mt-1 inline-block px-2 py-1 text-xs font-bold text-brand-700 hover:underline"
          >
            Xem cả bài trên một trang
          </Link>
        </div>
      )}
    </li>
  );
}
