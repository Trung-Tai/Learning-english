"use client";

import { Check, X } from "lucide-react";
import type { GrammarBlock } from "@/core/interfaces/lesson";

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

export function GrammarLesson({ grammar }: { grammar: GrammarBlock }) {
  return (
    <section className="card p-5 sm:p-8">
      <div className="eyebrow">Ngữ pháp</div>
      <h2 className="mt-1 text-2xl font-extrabold text-ink">{grammar.title}</h2>
      <p className="mt-4 rounded-2xl border-l-4 border-sun-400 bg-sun-50 p-4 text-sm leading-relaxed font-medium text-ink sm:text-base">
        {grammar.summary}
      </p>

      {/* Công thức (track Đi làm) */}
      {grammar.tenses && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {grammar.tenses.map((t) => (
            <div key={t.name} data-study-item={t.name} className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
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
      {grammar.whenToUse && (
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {grammar.whenToUse.map((item, idx) => (
            <div key={idx} data-study-item={item.type} className="rounded-2xl bg-brand-50 p-4 text-sm">
              <div className="font-extrabold text-ink">{item.type}</div>
              <p className="mt-1.5 leading-relaxed text-slate-700">{item.rule}</p>
              <p className="mt-3 font-bold text-brand-700">{item.exampleEn}</p>
              <p className="text-slate-600">{item.exampleVi}</p>
            </div>
          ))}
        </div>
      )}

      {/* Lỗi hay sai */}
      {grammar.whenNotToUse && grammar.whenNotToUse.length > 0 && (
        <div className="mt-8">
          <h3 className="text-xs font-bold tracking-[0.14em] text-rose-700 uppercase">
            Khi nào không dùng &amp; lỗi hay sai
          </h3>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {grammar.whenNotToUse.map((trap, i) => (
              <div key={i} data-study-item={trap.rule.slice(0, 140)} className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 text-sm">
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
  );
}
