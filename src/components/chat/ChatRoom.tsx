"use client";

import {
  ArrowUp,
  Check,
  Languages,
  Loader2,
  MessageSquarePlus,
  MessagesSquare,
  Mic,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatConversationDto, ChatMessageDto } from "@/core/interfaces/types";
import { apiFetch } from "@/lib/apiFetch";
import { createSpeechRecognition, type SpeechRecognitionLike } from "@/lib/speechRecognition";
import { useApp } from "../providers/AppContext";

const MAX_LENGTH = 2000;
const AUTO_SPEAK_KEY = "engpath_chat_auto_speak";

const STARTERS = [
  { label: "Giới thiệu bản thân", text: "Hi! Can we practise introducing ourselves? I am a beginner." },
  { label: "Phỏng vấn xin việc", text: "Let's role-play a job interview. You are the interviewer." },
  { label: "Đặt phòng khách sạn", text: "Let's role-play at a hotel. You are the receptionist and I am a guest." },
  { label: "Giải thích ngữ pháp", text: "Giải thích giúp mình khi nào dùng thì hiện tại hoàn thành, kèm ví dụ dễ hiểu." },
];

const MIC_ERRORS: Record<string, string> = {
  "not-allowed": "Trình duyệt đang chặn micro. Hãy cho phép micro ở biểu tượng cạnh thanh địa chỉ rồi thử lại.",
  "service-not-allowed": "Trình duyệt không cho dùng nhận giọng nói trên trang này.",
  "audio-capture": "Không tìm thấy micro. Hãy kiểm tra micro đã cắm hoặc đã bật chưa.",
  "no-speech": "Chưa nghe thấy giọng nói. Bạn hãy bấm mic và nói lại.",
  network: "Nhận giọng nói cần có mạng. Hãy kiểm tra kết nối rồi thử lại.",
};

/** Gọi API và trả về phần data; lỗi được ném ra kèm thông báo tiếng Việt của máy chủ. */
async function callApi<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await apiFetch(url, init);
  } catch {
    throw new Error("Không kết nối được tới máy chủ. Hãy kiểm tra mạng rồi thử lại.");
  }
  const json = (await res.json().catch(() => null)) as { data?: T; error?: { message?: string } } | null;
  if (res.status === 401) throw new Error("Phiên đăng nhập đã hết hạn. Hãy tải lại trang để đăng nhập.");
  if (!res.ok || !json?.data) throw new Error(json?.error?.message ?? "Có lỗi xảy ra. Bạn hãy thử lại.");
  return json.data;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Có lỗi xảy ra.");

export function ChatRoom() {
  const { speakEnglish } = useApp();

  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [conversations, setConversations] = useState<ChatConversationDto[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pendingText, setPendingText] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  // Đoạn chat đang mở; kết quả tải về trễ của đoạn khác sẽ bị bỏ qua.
  const openIdRef = useRef<string | null>(null);

  const sending = pendingText !== null;

  const openConversation = useCallback(async (id: string) => {
    openIdRef.current = id;
    setActiveId(id);
    setMessages([]);
    setHasMore(false);
    setError(null);
    setLoading(true);
    try {
      const data = await callApi<{ messages: ChatMessageDto[]; hasMore: boolean }>(
        `/api/v1/chat/conversations/${id}`
      );
      if (openIdRef.current !== id) return;
      setMessages(data.messages);
      setHasMore(data.hasMore);
    } catch (e) {
      if (openIdRef.current === id) setError(messageOf(e));
    } finally {
      if (openIdRef.current === id) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setAutoSpeak(window.localStorage.getItem(AUTO_SPEAK_KEY) === "1");
    let cancelled = false;
    const load = async () => {
      try {
        const data = await callApi<{ enabled: boolean; conversations: ChatConversationDto[] }>(
          "/api/v1/chat/conversations"
        );
        if (cancelled) return;
        setEnabled(data.enabled);
        setConversations(data.conversations);
        if (data.conversations[0]) await openConversation(data.conversations[0].id);
        else setLoading(false);
      } catch (e) {
        if (cancelled) return;
        setError(messageOf(e));
        setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
      recognitionRef.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, [openConversation]);

  // Cuộn xuống tin mới nhất; tải thêm tin cũ không đổi tin cuối nên không bị kéo xuống.
  const lastMessageId = messages.at(-1)?.id;
  useEffect(() => {
    const box = scrollRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [lastMessageId, pendingText]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    const full = el.scrollHeight + el.offsetHeight - el.clientHeight; // cộng cả viền
    el.style.height = `${Math.min(full, 160)}px`;
    el.style.overflowY = full > 160 ? "auto" : "hidden";
  }, [draft]);

  const startNew = () => {
    openIdRef.current = null;
    setActiveId(null);
    setMessages([]);
    setHasMore(false);
    setError(null);
    setLoading(false);
    inputRef.current?.focus();
  };

  const loadOlder = async () => {
    if (!activeId || !messages[0]) return;
    const box = scrollRef.current;
    const fromBottom = box ? box.scrollHeight - box.scrollTop : 0;
    try {
      const data = await callApi<{ messages: ChatMessageDto[]; hasMore: boolean }>(
        `/api/v1/chat/conversations/${activeId}?before=${messages[0].id}`
      );
      if (openIdRef.current !== activeId) return;
      setMessages((prev) => [...data.messages, ...prev]);
      setHasMore(data.hasMore);
      requestAnimationFrame(() => {
        if (box) box.scrollTop = box.scrollHeight - fromBottom;
      });
    } catch (e) {
      setError(messageOf(e));
    }
  };

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || sending || loading || !enabled) return;
    recognitionRef.current?.abort();
    setError(null);
    setDraft("");
    setPendingText(content);
    try {
      const data = await callApi<{ conversation: ChatConversationDto; messages: ChatMessageDto[] }>(
        "/api/v1/chat/messages",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversationId: activeId ?? undefined, content }),
        }
      );
      openIdRef.current = data.conversation.id;
      setActiveId(data.conversation.id);
      setMessages((prev) => [...prev, ...data.messages]);
      setConversations((prev) => [
        data.conversation,
        ...prev.filter((c) => c.id !== data.conversation.id),
      ]);
      const answer = data.messages.at(-1);
      // Không có bản dịch nghĩa là câu trả lời bằng tiếng Việt, không đọc bằng giọng Anh.
      if (autoSpeak && answer?.translationVi) speakEnglish(answer.content);
    } catch (e) {
      setError(messageOf(e));
      // Trả lại nội dung để người học không phải gõ lại.
      setDraft((current) => current || content);
    } finally {
      setPendingText(null);
      inputRef.current?.focus();
    }
  };

  const remove = async (conversation: ChatConversationDto) => {
    if (!window.confirm(`Xóa đoạn chat “${conversation.title}”? Không khôi phục lại được.`)) return;
    try {
      await callApi(`/api/v1/chat/conversations/${conversation.id}`, { method: "DELETE" });
      setConversations((prev) => prev.filter((c) => c.id !== conversation.id));
      if (openIdRef.current === conversation.id) startNew();
    } catch (e) {
      setError(messageOf(e));
    }
  };

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const recognition = createSpeechRecognition();
    if (!recognition) {
      setError("Trình duyệt này chưa hỗ trợ nói thành chữ. Hãy dùng Chrome hoặc Microsoft Edge.");
      return;
    }
    window.speechSynthesis?.cancel(); // để mic không thu lại giọng máy đang đọc
    setError(null);
    const before = draft.trim();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onresult = (ev) => {
      const spoken = Array.from(ev.results, (r) => r[0].transcript.trim()).join(" ");
      setDraft([before, spoken].filter(Boolean).join(" ").slice(0, MAX_LENGTH));
    };
    recognition.onerror = (ev) => {
      if (ev.error !== "aborted") setError(MIC_ERRORS[ev.error] ?? "Không thu được giọng nói. Bạn hãy thử lại.");
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      setListening(false);
      inputRef.current?.focus();
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setError("Chưa bật được mic. Bạn hãy thử lại.");
    }
  };

  const toggleAutoSpeak = () => {
    const next = !autoSpeak;
    setAutoSpeak(next);
    window.localStorage.setItem(AUTO_SPEAK_KEY, next ? "1" : "0");
    if (!next) window.speechSynthesis?.cancel();
  };

  return (
    <div className="grid gap-4 lg:h-[calc(100dvh-8.5rem)] lg:min-h-[520px] lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Danh sách đoạn chat */}
      <aside className="card flex min-h-0 flex-col p-3">
        <button type="button" onClick={startNew} disabled={sending} className="btn btn-primary btn-sm w-full py-2.5">
          <MessageSquarePlus className="h-4 w-4" />
          Đoạn chat mới
        </button>
        {conversations.length > 0 && (
          <ul className="mt-3 max-h-36 space-y-1 overflow-y-auto lg:max-h-none lg:flex-1">
            {conversations.map((c) => {
              const isActive = c.id === activeId;
              return (
                <li
                  key={c.id}
                  className={`flex items-center rounded-xl transition ${isActive ? "bg-brand-50" : "hover:bg-slate-100"}`}
                >
                  <button
                    type="button"
                    onClick={() => void openConversation(c.id)}
                    disabled={sending}
                    aria-current={isActive ? "true" : undefined}
                    className={`min-w-0 flex-1 cursor-pointer truncate px-3 py-2 text-left text-sm font-semibold ${
                      isActive ? "text-brand-700" : "text-slate-700"
                    }`}
                  >
                    {c.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(c)}
                    disabled={sending}
                    aria-label={`Xóa đoạn chat ${c.title}`}
                    title="Xóa đoạn chat"
                    className="mr-1 cursor-pointer rounded-lg p-2 text-slate-400 transition hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      {/* Khung chat */}
      <section className="card flex h-[calc(100dvh-17.5rem)] min-h-[440px] flex-col overflow-hidden lg:h-auto lg:min-h-0">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold text-ink">Chat AI</h1>
            <p className="truncate text-xs text-slate-600">Nói chuyện tiếng Anh, sai đâu sửa đó</p>
          </div>
          <button
            type="button"
            onClick={toggleAutoSpeak}
            aria-pressed={autoSpeak}
            className={`btn btn-sm shrink-0 ${autoSpeak ? "btn-sun" : "btn-ghost"}`}
          >
            {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {autoSpeak ? "Tự đọc: bật" : "Tự đọc: tắt"}
          </button>
        </header>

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

          {!loading && messages.length === 0 && !sending && enabled !== null && (
            <div className="mx-auto max-w-lg py-6 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-sun-300">
                <MessagesSquare className="h-6 w-6" />
              </span>
              {enabled ? (
                <>
                  <h2 className="mt-4 text-xl font-extrabold text-ink">Hôm nay mình nói chuyện gì?</h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Gõ hoặc bấm mic để nói. Bí từ thì cứ viết tiếng Việt, AI sẽ chỉ cách nói bằng tiếng Anh.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {STARTERS.map((s) => (
                      <button key={s.label} type="button" onClick={() => void send(s.text)} className="btn btn-ghost btn-sm">
                        {s.label}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <h2 className="mt-4 text-xl font-extrabold text-ink">Chat AI chưa được bật</h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Quản trị viên cần điền <code className="font-semibold">ANTHROPIC_API_KEY</code> vào file{" "}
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
            disabled={sending || !enabled}
            aria-label={listening ? "Dừng thu âm" : "Nói bằng mic"}
            aria-pressed={listening}
            title={listening ? "Dừng thu âm" : "Nói bằng mic"}
            className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition disabled:pointer-events-none disabled:opacity-50 ${
              listening ? "animate-pulse bg-rose-600 text-white" : "bg-sun-300 text-ink hover:bg-sun-400"
            }`}
          >
            {listening ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-5 w-5" />}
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
            disabled={!enabled}
            aria-label="Tin nhắn"
            placeholder={listening ? "Đang nghe bạn nói tiếng Anh..." : "Viết tiếng Anh ở đây..."}
            className="input min-h-11 flex-1 resize-none rounded-3xl px-4 py-2.5 text-base"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending || loading || !enabled}
            aria-label="Gửi"
            title="Gửi"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand-600 text-white transition hover:bg-brand-700 disabled:pointer-events-none disabled:opacity-50"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        </form>
      </section>
    </div>
  );
}

function UserMessage({ message, onSpeak }: { message: ChatMessageDto; onSpeak: (text: string) => void }) {
  const { corrections } = message;
  return (
    <div className="ml-auto flex max-w-[85%] flex-col items-end gap-2">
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
