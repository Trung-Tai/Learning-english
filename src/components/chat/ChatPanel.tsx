"use client";

import { ArrowUp, Check, Languages, Loader2, MessagesSquare, Mic, Square, Volume2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { ChatMessageDto } from "@/core/interfaces/types";
import { MAX_LENGTH, type ChatSession } from "./useChatSession";

export interface ChatStarter {
  label: string;
  text: string;
}

/** Danh sách tin và ô nhập; dùng chung cho trang Chat AI và khung chat cạnh bài học. */
export function ChatPanel({
  chat,
  emptyTitle,
  emptyText,
  starters,
  placeholder,
  composerTop,
}: {
  chat: ChatSession;
  emptyTitle: string;
  emptyText: string;
  starters: ChatStarter[];
  placeholder: string;
  /** Nội dung nằm ngay trên ô nhập. */
  composerTop?: ReactNode;
}) {
  const {
    enabled, canChat, confirmAdult, messages, hasMore, loading, pendingText, sending, draft, setDraft, error, listening,
    micLang, setMicLang, scrollRef, inputRef, loadOlder, send, toggleMic, speakEnglish,
  } = chat;

  return (
    <>
      <div ref={scrollRef} aria-live="polite" className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5">
        {hasMore && (
          <div className="text-center">
            <button type="button" onClick={() => void loadOlder()} className="btn btn-ghost btn-sm">
              Xem tin cũ hơn
            </button>
          </div>
        )}

        {loading && (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" />
            Đang tải đoạn chat...
          </p>
        )}

        {!loading && enabled && !canChat && <AdultGate onConfirm={confirmAdult} />}

        {!loading && messages.length === 0 && !sending && (canChat || enabled === false) && (
          <div className="mx-auto max-w-lg py-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-sun-300">
              <MessagesSquare className="h-6 w-6" />
            </span>
            {canChat ? (
              <>
                <h2 className="mt-4 text-xl font-extrabold text-ink">{emptyTitle}</h2>
                <p className="mt-1.5 text-sm text-slate-600">{emptyText}</p>
                {starters.length > 0 && (
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {starters.map((s) => (
                      <button key={s.label} type="button" onClick={() => void send(s.text)} className="btn btn-ghost btn-sm">
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <h2 className="mt-4 text-xl font-extrabold text-ink">Chat AI chưa được bật</h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Quản trị viên cần điền <code className="font-semibold">GEMINI_API_KEY</code> vào file{" "}
                  <code className="font-semibold">.env</code> rồi khởi động lại web.
                </p>
              </>
            )}
          </div>
        )}

        {messages.map((m) =>
          m.role === "user" ? (
            <UserMessage key={m.id} message={m} onSpeak={speakEnglish} />
          ) : (
            <TutorMessage key={m.id} message={m} onSpeak={speakEnglish} />
          )
        )}

        {sending && (
          <>
            <div className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-lg bg-brand-600 px-4 py-2.5 text-sm break-words whitespace-pre-wrap text-white opacity-70 sm:text-base">
              {pendingText}
            </div>
            <p className="flex items-center gap-2 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin" />
              AI đang trả lời...
            </p>
          </>
        )}
      </div>

      {error && (
        <p role="alert" className="border-t border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 sm:px-5">
          {error}
        </p>
      )}

      {composerTop}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
        className="flex items-end gap-2 border-t border-slate-200 p-3 sm:p-4"
      >
        <button
          type="button"
          onClick={toggleMic}
          disabled={sending || !canChat}
          aria-label={listening ? "Dừng thu âm" : "Nói bằng mic"}
          aria-pressed={listening}
          title={listening ? "Dừng thu âm" : "Nói bằng mic"}
          className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition disabled:pointer-events-none disabled:opacity-50 ${
            listening ? "animate-pulse bg-rose-600 text-white" : "bg-sun-300 text-ink hover:bg-sun-400"
          }`}
        >
          {listening ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-5 w-5" />}
        </button>
        <button
          type="button"
          onClick={() => setMicLang(micLang === "vi" ? "en" : "vi")}
          disabled={listening || !canChat}
          aria-label={`Mic đang nghe tiếng ${micLang === "vi" ? "Việt" : "Anh"}, bấm để đổi`}
          title={`Mic đang nghe tiếng ${micLang === "vi" ? "Việt" : "Anh"}, bấm để đổi`}
          className="h-11 shrink-0 cursor-pointer rounded-full px-1.5 text-xs font-extrabold text-slate-600 transition hover:text-ink disabled:pointer-events-none disabled:opacity-50"
        >
          {micLang === "vi" ? "VI" : "EN"}
        </button>
        <textarea
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            // isComposing: Enter đang dùng để chốt chữ của bộ gõ tiếng Việt
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send(draft);
            }
          }}
          rows={1}
          maxLength={MAX_LENGTH}
          readOnly={listening}
          disabled={!canChat}
          aria-label="Tin nhắn"
          placeholder={listening ? `Đang nghe bạn nói tiếng ${micLang === "vi" ? "Việt" : "Anh"}...` : placeholder}
          className="input min-h-11 flex-1 resize-none rounded-3xl px-4 py-2.5 text-base"
        />
        <button
          type="submit"
          disabled={!draft.trim() || sending || loading || !canChat}
          aria-label="Gửi"
          title="Gửi"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand-600 text-white transition hover:bg-brand-700 disabled:pointer-events-none disabled:opacity-50"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      </form>
    </>
  );
}

/** Điều khoản của Gemini API chỉ cho người từ 18 tuổi dùng, nên phải xác nhận trước khi chat. */
function AdultGate({ onConfirm }: { onConfirm: () => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  return (
    <div className="mx-auto max-w-md py-6 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-lg font-extrabold text-sun-300">
        18+
      </span>
      <h2 className="mt-4 text-xl font-extrabold text-ink">Bạn đã đủ 18 tuổi chưa?</h2>
      <p className="mt-1.5 text-sm text-slate-600">
        Chat AI dùng Gemini của Google và chỉ dành cho người từ 18 tuổi. Tin nhắn được gửi tới Google để trả lời, nên
        bạn đừng viết thông tin riêng tư.
      </p>
      <button
        type="button"
        disabled={saving}
        onClick={() => {
          setSaving(true);
          void onConfirm().finally(() => setSaving(false));
        }}
        className="btn btn-primary mt-5"
      >
        Tôi đã đủ 18 tuổi
      </button>
      <p className="mt-4 text-sm text-slate-600">Chưa đủ tuổi thì bạn vẫn học bài và ôn từ bình thường.</p>
    </div>
  );
}

function UserMessage({ message, onSpeak }: { message: ChatMessageDto; onSpeak: (text: string) => void }) {
  const { corrections } = message;
  return (
    <div data-question className="ml-auto flex max-w-[85%] flex-col items-end gap-2">
      <div className="rounded-3xl rounded-br-lg bg-brand-600 px-4 py-2.5 text-sm break-words whitespace-pre-wrap text-white sm:text-base">
        {message.content}
      </div>

      {corrections?.length === 0 && (
        <p className="flex items-center gap-1 text-xs font-bold text-emerald-700">
          <Check className="h-3.5 w-3.5" />
          Không có lỗi
        </p>
      )}

      {corrections && corrections.length > 0 && (
        <div className="rounded-2xl border-l-4 border-sun-400 bg-sun-50 p-3.5 text-sm text-ink">
          <p className="font-extrabold">Sửa lỗi ({corrections.length})</p>
          <ul className="mt-2 space-y-3">
            {corrections.map((c, i) => (
              <li key={i}>
                <p className="text-rose-700 line-through decoration-rose-300">{c.original}</p>
                <p className="flex items-start gap-1.5 font-bold text-emerald-700">
                  <span>{c.corrected}</span>
                  <button
                    type="button"
                    onClick={() => onSpeak(c.corrected)}
                    aria-label="Nghe câu đúng"
                    title="Nghe câu đúng"
                    className="mt-0.5 shrink-0 cursor-pointer text-brand-600 hover:text-brand-800"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </p>
                <p className="mt-0.5 text-slate-700">{c.explanationVi}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function TutorMessage({ message, onSpeak }: { message: ChatMessageDto; onSpeak: (text: string) => void }) {
  const [showVi, setShowVi] = useState(false);
  return (
    <div className="max-w-[85%]">
      <div className="w-fit rounded-3xl rounded-bl-lg bg-slate-100 px-4 py-2.5 text-sm break-words whitespace-pre-wrap text-ink sm:text-base">
        {message.content}
        {showVi && message.translationVi && (
          <p className="mt-2 border-t border-slate-300 pt-2 text-sm text-slate-600">{message.translationVi}</p>
        )}
      </div>
      {message.translationVi && (
        <div className="mt-1.5 flex gap-1 pl-1">
          <button
            type="button"
            onClick={() => onSpeak(message.content)}
            className="flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-ink"
          >
            <Volume2 className="h-3.5 w-3.5" />
            Nghe
          </button>
          <button
            type="button"
            onClick={() => setShowVi((v) => !v)}
            aria-expanded={showVi}
            className="flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-ink"
          >
            <Languages className="h-3.5 w-3.5" />
            {showVi ? "Ẩn bản dịch" : "Xem bản dịch"}
          </button>
        </div>
      )}
    </div>
  );
}
