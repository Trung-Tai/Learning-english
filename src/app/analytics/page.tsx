"use client";

import { Activity, BarChart3, Clock, RefreshCw, ShieldAlert, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/providers/AppContext";
import type { AnalyticsSummaryDto } from "@/core/interfaces/types";

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h} giờ ${m} phút`;
  if (m > 0) return `${m} phút ${s} giây`;
  return `${s} giây`;
}

export default function AnalyticsPage() {
  const [summary, setSummary] = useState<AnalyticsSummaryDto | null>(null);
  const [days, setDays] = useState(7);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { user, authLoading } = useApp();
  const isAdmin = user?.role === "ADMIN";

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/analytics/summary?days=${days}`, { credentials: "include" });
      if (res.status === 401 || res.status === 403) {
        throw new Error("Phiên đăng nhập không có quyền quản trị. Hãy đăng nhập lại bằng tài khoản admin.");
      }
      if (!res.ok) {
        throw new Error("Không tải được thống kê từ PostgreSQL (kiểm tra kết nối database).");
      }
      const json = (await res.json()) as { data?: AnalyticsSummaryDto };
      if (json.data) setSummary(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [days, isAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const maxVisits = Math.max(1, ...(summary?.dailySeries.map((d) => d.visits) ?? [1]));

  if (authLoading) {
    return <p className="text-sm text-slate-500">Đang kiểm tra quyền truy cập...</p>;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <ShieldAlert className="mx-auto h-8 w-8 text-[#4682B4]" />
        <h1 className="mt-3 text-lg font-extrabold text-[#1E293B]">Trang dành cho quản trị viên</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Thống kê truy cập và thời gian sử dụng chỉ hiển thị với tài khoản admin.
        </p>
        <Link
          href={user ? "/" : "/login"}
          className="mt-4 inline-block rounded-xl bg-[#4682B4] px-4 py-2 text-sm font-bold text-white hover:bg-[#336691]"
        >
          {user ? "Về trang chủ" : "Đăng nhập"}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1E293B]">
            Thống kê Truy cập &amp; Thời gian Sử dụng
          </h1>
          <p className="text-sm text-slate-600">
            Dữ liệu ghi nhận trực tiếp vào PostgreSQL qua REST API (`/api/v1/analytics/...`).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
          >
            <option value={7}>7 ngày gần đây</option>
            <option value={14}>14 ngày gần đây</option>
            <option value={30}>30 ngày gần đây</option>
          </select>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4682B4] px-4 py-2 text-sm font-bold text-white hover:bg-[#336691]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-300 bg-[#FFF1A6] p-4 text-sm font-semibold text-[#1E293B]">
          {error}
        </div>
      )}

      {/* KPI CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>TỔNG LƯỢT TRUY CẬP</span>
            <BarChart3 className="h-4 w-4 text-[#4682B4]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#1E293B]">
            {summary?.totalVisits ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">Hôm nay: {summary?.todayVisits ?? 0} lượt</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>NGƯỜI DÙNG DUY NHẤT</span>
            <Users className="h-4 w-4 text-[#4682B4]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#1E293B]">
            {summary?.uniqueVisitors ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Đã đăng ký tài khoản: {summary?.registeredUsersCount ?? 0}
          </div>
        </div>

        <div className="rounded-2xl border border-[#F2DC6B] bg-[#FFF1A6] p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[#336691]">
            <span>TỔNG THỜI GIAN HỌC</span>
            <Clock className="h-4 w-4 text-[#4682B4]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#1E293B]">
            {summary ? formatDuration(summary.totalStudySeconds) : "0 giây"}
          </div>
          <div className="mt-1 text-xs font-medium text-slate-700">
            Trung bình/phiên: {summary ? formatDuration(summary.averageSessionSeconds) : "0s"}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>ĐANG HỌC HIỆN TẠI</span>
            <Activity className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-emerald-700">
            {summary?.activeSessionsCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">Hoạt động trong 2 phút qua</div>
        </div>
      </div>

      {/* BAR CHART */}
      {summary && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="mb-4 text-lg font-bold text-[#1E293B]">
            Lưu lượng truy cập &amp; Phút học theo ngày
          </h2>
          <div className="grid grid-cols-7 gap-3 pt-4">
            {summary.dailySeries.slice(-7).map((point) => {
              const heightPct = Math.max(8, Math.round((point.visits / maxVisits) * 100));
              return (
                <div key={point.date} className="flex flex-col items-center gap-2">
                  <div className="text-xs font-bold text-[#4682B4]">{point.visits} lượt</div>
                  <div className="flex h-36 w-full items-end justify-center rounded-xl bg-[#F7FAFC] p-2">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className="w-full max-w-[36px] rounded-t-lg bg-[#4682B4] transition-all"
                      title={`${point.date}: ${point.visits} lượt, ${point.studyMinutes} phút học`}
                    />
                  </div>
                  <div className="rounded bg-[#FFF1A6] px-1.5 py-0.5 text-[10px] font-bold text-[#1E293B]">
                    {point.studyMinutes}p
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">{point.date.slice(5)}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TOP UNITS & RECENT SESSIONS */}
      {summary && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="mb-3 text-base font-bold text-[#1E293B]">Bài học được học nhiều nhất</h3>
            {summary.topUnits.length === 0 ? (
              <p className="text-sm text-slate-500">Chưa có phiên học bài cụ thể nào.</p>
            ) : (
              <div className="space-y-2.5">
                {summary.topUnits.map((u) => (
                  <div
                    key={u.unitId}
                    className="flex items-center justify-between rounded-xl bg-[#F7FAFC] px-3.5 py-2.5 text-sm"
                  >
                    <div>
                      <div className="font-bold text-[#1E293B]">{u.unitId}</div>
                      <div className="text-xs text-slate-500">
                        {u.track} · {u.sessionsCount} phiên học
                      </div>
                    </div>
                    <span className="rounded-lg bg-[#FFF1A6] px-2.5 py-1 text-xs font-extrabold text-[#1E293B]">
                      {formatDuration(u.totalSeconds)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="mb-3 text-base font-bold text-[#1E293B]">Phiên sử dụng gần đây</h3>
            {summary.recentSessions.length === 0 ? (
              <p className="text-sm text-slate-500">Chưa có phiên sử dụng nào.</p>
            ) : (
              <div className="space-y-2.5">
                {summary.recentSessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-bold text-[#1E293B]">
                        <span>{s.userName}</span>
                        {s.isActive && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-700">
                            Online
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500">
                        {s.unitId ? `Đang học: ${s.unitId}` : "Xem trang tổng quan"}
                      </div>
                    </div>
                    <div className="text-right font-bold text-[#4682B4]">
                      {formatDuration(s.durationSeconds)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
