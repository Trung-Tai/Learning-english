"use client";

import { KeyRound, Lock, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/components/providers/AppContext";

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json()) as { success?: boolean; error?: { message?: string } };
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Đăng nhập thất bại.");
        return;
      }
      await refreshUser();
      router.push("/");
    } catch {
      setError("Không thể kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4682B4] text-[#FFF1A6]">
          <KeyRound className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#1E293B]">Đăng nhập EngPath</h1>
        <p className="mt-1 text-xs text-slate-500">
          Xác thực JWT Bearer + OAuth 2.0 để lưu tiến độ học vào PostgreSQL
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Email</label>
          <div className="relative">
            <Mail className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-[#4682B4] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Mật khẩu</label>
          <div className="relative">
            <Lock className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-[#4682B4] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[#4682B4] py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#336691] disabled:opacity-60"
        >
          {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
        <div className="h-px flex-1 bg-slate-200" />
        <span>hoặc OAuth 2.0</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <a
          href="/api/v1/auth/oauth/google"
          className="flex items-center justify-center rounded-xl border border-slate-300 py-2 text-xs font-bold text-slate-700 hover:bg-[#EAF2F8]"
        >
          Google OAuth 2.0
        </a>
        <a
          href="/api/v1/auth/oauth/github"
          className="flex items-center justify-center rounded-xl border border-slate-300 py-2 text-xs font-bold text-slate-700 hover:bg-[#EAF2F8]"
        >
          GitHub OAuth 2.0
        </a>
      </div>

      <p className="mt-5 text-center text-xs text-slate-600">
        Chưa có tài khoản?{" "}
        <Link href="/register" className="font-bold text-[#4682B4] hover:underline">
          Đăng ký miễn phí
        </Link>
      </p>
    </div>
  );
}
