"use client";

import { Lock, Mail, User, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/components/providers/AppContext";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshUser } = useApp();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, email, password }),
      });
      const json = (await res.json()) as { success?: boolean; error?: { message?: string } };
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Đăng ký thất bại.");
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
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF1A6] text-[#4682B4]">
          <UserPlus className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#1E293B]">Tạo tài khoản học tập</h1>
        <p className="mt-1 text-xs text-slate-500">Lưu điểm, từ vựng đã thuộc và thời gian học cá nhân</p>
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Họ tên</label>
          <div className="relative">
            <User className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nguyễn Văn A"
              className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-[#4682B4] focus:outline-none"
            />
          </div>
        </div>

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
          <label className="mb-1 block text-xs font-bold text-slate-700">Mật khẩu (tối thiểu 6 ký tự)</label>
          <div className="relative">
            <Lock className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="password"
              required
              minLength={6}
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
          {submitting ? "Đang tạo tài khoản..." : "Đăng ký ngay"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-slate-600">
        Đã có tài khoản?{" "}
        <Link href="/login" className="font-bold text-[#4682B4] hover:underline">
          Đăng nhập
        </Link>
      </p>
    </div>
  );
}
