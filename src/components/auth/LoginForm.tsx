"use client";

import { KeyRound, Lock, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const PROVIDER_LABELS: Record<string, string> = { google: "Google", github: "GitHub" };

export function LoginForm({
  next,
  providers,
  oauthFailed,
}: {
  next: string;
  /** Các cách đăng nhập nhanh đã được cấu hình trên máy chủ. */
  providers: string[];
  oauthFailed: boolean;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    oauthFailed ? "Chưa đăng nhập được bằng tài khoản ngoài. Bạn thử lại hoặc dùng email nhé." : null
  );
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
      // Tải lại cả trang để máy chủ và giao diện cùng nhận phiên đăng nhập mới.
      window.location.assign(next);
    } catch {
      setError("Không thể kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card mx-auto mt-6 max-w-md p-7 sm:p-9">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-sun-300">
          <KeyRound className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-extrabold text-ink">Đăng nhập EngPath</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Bạn cần đăng nhập để vào học. Chưa có tài khoản thì đăng ký miễn phí.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">Email</label>
          <div className="relative">
            <Mail className="absolute top-3.5 left-3.5 h-4 w-4 text-slate-400" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input pl-10"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">Mật khẩu</label>
          <div className="relative">
            <Lock className="absolute top-3.5 left-3.5 h-4 w-4 text-slate-400" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="input pl-10"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn btn-primary w-full py-3"
        >
          {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>
      </form>

      {providers.length > 0 && (
        <>
          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200" />
            <span>hoặc tiếp tục với</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>
          <div className="flex gap-2.5">
            {providers.map((name) => (
              <a key={name} href={`/api/v1/auth/oauth/${name}`} className="btn btn-ghost flex-1 py-2.5">
                {PROVIDER_LABELS[name] ?? name}
              </a>
            ))}
          </div>
        </>
      )}

      <p className="mt-6 text-center text-sm text-slate-600">
        Chưa có tài khoản?{" "}
        <Link
          href={next === "/" ? "/register" : `/register?next=${encodeURIComponent(next)}`}
          className="font-bold text-brand-700 hover:underline">
          Đăng ký miễn phí
        </Link>
      </p>
    </div>
  );
}
