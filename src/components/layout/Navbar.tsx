"use client";

import { BarChart3, BookOpen, Clock, GraduationCap, LogIn, LogOut, UserCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "../providers/AppContext";

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function Navbar() {
  const pathname = usePathname();
  const { user, sessionSeconds, logout } = useApp();

  const isAdmin = user?.role === "ADMIN";

  const navItems = [
    { href: "/", label: "Trang chủ", icon: BookOpen },
    { href: "/learn/worker_fast_track/worker-u01", label: "Đi làm cấp tốc", icon: UserCheck },
    { href: "/learn/thpt_8plus/thpt-lv3-u01", label: "THPT 8+", icon: GraduationCap },
    ...(isAdmin ? [{ href: "/analytics", label: "Thống kê truy cập", icon: BarChart3 }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#366b96] bg-[#4682B4] text-white shadow-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1A6] font-extrabold text-[#1E293B] shadow-sm">
            EP
          </div>
          <div>
            <div className="text-base font-bold leading-tight tracking-tight">EngPath Local</div>
            <div className="text-[11px] text-[#E6F1FA]">Đi làm cấp tốc &amp; THPT 8+</div>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href.split("/").slice(0, 3).join("/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? "bg-[#FFF1A6] text-[#1E293B] shadow-sm"
                    : "text-white/90 hover:bg-white/15 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          {isAdmin && (
            <div
              title="Thời gian học thực tế trong phiên này"
              className="flex items-center gap-1.5 rounded-full bg-[#FFF1A6] px-3 py-1 text-xs font-bold text-[#1E293B]"
            >
              <Clock className="h-3.5 w-3.5 text-[#4682B4]" />
              <span>{formatDuration(sessionSeconds)}</span>
            </div>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold sm:inline-block">
                {user.name}
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="flex items-center gap-1 rounded-lg border border-white/30 px-2.5 py-1 text-xs font-semibold hover:bg-white/15"
              >
                <LogOut className="h-3.5 w-3.5" />
                Thoát
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#4682B4] shadow-sm transition hover:bg-[#FFF1A6] hover:text-[#1E293B]"
            >
              <LogIn className="h-3.5 w-3.5" />
              Đăng nhập
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
