"use client";

import { BarChart3, Briefcase, Clock, GraduationCap, Home, LogIn, LogOut, MessagesSquare } from "lucide-react";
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
  const { user, authLoading, sessionSeconds, logout } = useApp();

  const isAdmin = user?.role === "ADMIN";

  const navItems = [
    { href: "/", label: "Trang chủ", icon: Home },
    { href: "/learn/worker_fast_track/worker-u01", label: "Đi làm cấp tốc", icon: Briefcase },
    { href: "/learn/thpt_8plus/thpt-lv1-u01", label: "THPT 8+", icon: GraduationCap },
    { href: "/chat", label: "Chat AI", icon: MessagesSquare },
    ...(isAdmin ? [{ href: "/analytics", label: "Thống kê", icon: BarChart3 }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-sm font-extrabold tracking-tight text-sun-300">
            EP
          </span>
          <span className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight text-ink">EngPath</span>
            <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
              Đi làm cấp tốc · THPT 8+
            </span>
          </span>
        </Link>

        {/* Chưa đăng nhập thì chưa vào được bài học, nên không hiện menu */}
        {user && <nav className="no-scrollbar order-3 -mx-1 flex w-full items-center justify-between overflow-x-auto px-1 sm:justify-start sm:gap-1 md:order-none md:mx-0 md:w-auto md:px-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href.split("/").slice(0, 3).join("/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-1.5 rounded-full px-2 py-2 text-[13px] font-semibold whitespace-nowrap sm:px-3.5 sm:text-sm transition ${
                  active ? "bg-ink text-white" : "text-slate-600 hover:bg-white hover:text-ink"
                }`}
              >
                <Icon className={`hidden h-4 w-4 sm:block ${active ? "text-sun-300" : ""}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>}

        <div className="flex items-center gap-2">
          {isAdmin && (
            <div
              title="Thời gian học thực tế trong phiên này"
              className="chip chip-sun py-1.5 font-mono tabular-nums"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{formatDuration(sessionSeconds)}</span>
            </div>
          )}

          {user ? (
            <>
              <span className="hidden max-w-[140px] truncate text-sm font-semibold text-slate-700 sm:inline-block">
                {user.name}
              </span>
              <button type="button" onClick={() => void logout()} className="btn btn-ghost btn-sm">
                <LogOut className="h-3.5 w-3.5" />
                Thoát
              </button>
            </>
          ) : authLoading || pathname === "/login" ? null : (
            <Link href="/login" className="btn btn-ink btn-sm">
              <LogIn className="h-3.5 w-3.5" />
              Đăng nhập
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
