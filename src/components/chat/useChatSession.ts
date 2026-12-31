"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatConversationDto, ChatMessageDto, StudyContextInput } from "@/core/interfaces/types";
import { apiFetch } from "@/lib/apiFetch";
import { createSpeechRecognition, type SpeechRecognitionLike } from "@/lib/speechRecognition";
import { useApp } from "../providers/AppContext";

export const MAX_LENGTH = 2000;
const AUTO_SPEAK_KEY = "engpath_chat_auto_speak";

export type MicLang = "en" | "vi";

interface ChatSessionOptions {
  /** Đoạn chat mở sẵn khi vào; không trả về gì thì bắt đầu đoạn mới. */
  pickConversation: (conversations: ChatConversationDto[]) => ChatConversationDto | undefined;
  /** Nội dung bài học gửi kèm mỗi tin. */
  getStudyContext?: () => StudyContextInput | undefined;
  /** Báo mã đoạn chat đang dùng sau khi gửi tin, hoặc null khi bắt đầu đoạn mới. */
  onConversation?: (id: string | null) => void;
  /** Báo khi bắt đầu chờ AI, và khi có câu trả lời hoặc lỗi; vẫn được gọi dù khung chat đã gỡ khỏi trang. */
  onSending?: () => void;
  onSettled?: (result: { reply: string } | { error: string }) => void;
  /** Khung chat có đang hiện không; khi khép thì không tự đọc to câu trả lời. */
  visible?: boolean;
  initialMicLang?: MicLang;
}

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

export function useChatSession({
  pickConversation,
  getStudyContext,
  onConversation,
  onSending,
  onSettled,
  visible = true,
  initialMicLang = "en",
}: ChatSessionOptions) {
  const { speakEnglish } = useApp();

  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [adultConfirmed, setAdultConfirmed] = useState(false);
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
  const [micLang, setMicLang] = useState<MicLang>(initialMicLang);

  const options = useRef({ pickConversation, getStudyContext, onConversation, onSending, onSettled, visible });
  useEffect(() => {
    options.current = { pickConversation, getStudyContext, onConversation, onSending, onSettled, visible };
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  // Đoạn chat đang mở; kết quả tải về trễ của đoạn khác sẽ bị bỏ qua.
  const openIdRef = useRef<string | null>(null);

  const sending = pendingText !== null;
  const canChat = Boolean(enabled) && adultConfirmed;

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
        const data = await callApi<{
          enabled: boolean;
          adultConfirmed: boolean;
          conversations: ChatConversationDto[];
        }>("/api/v1/chat/conversations");
        if (cancelled) return;
        setEnabled(data.enabled);
        setAdultConfirmed(data.adultConfirmed);
        setConversations(data.conversations);
        const first = options.current.pickConversation(data.conversations);
        if (first) await openConversation(first.id);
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
    options.current.onConversation?.(null);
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
    if (!content || sending || loading || !canChat) return;
    recognitionRef.current?.abort();
    setError(null);
    setDraft("");
    setPendingText(content);
    options.current.onSending?.();
    try {
      const data = await callApi<{ conversation: ChatConversationDto; messages: ChatMessageDto[] }>(
        "/api/v1/chat/messages",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: activeId ?? undefined,
            content,
            studyContext: options.current.getStudyContext?.(),
          }),
        }
      );
      options.current.onConversation?.(data.conversation.id);
      openIdRef.current = data.conversation.id;
      setActiveId(data.conversation.id);
      setMessages((prev) => [...prev, ...data.messages]);
      setConversations((prev) => [
        data.conversation,
        ...prev.filter((c) => c.id !== data.conversation.id),
      ]);
      const answer = data.messages.at(-1);
      // Không có bản dịch nghĩa là câu trả lời bằng tiếng Việt, không đọc bằng giọng Anh.
      if (autoSpeak && options.current.visible && answer?.translationVi) speakEnglish(answer.content);
      options.current.onSettled?.({ reply: answer?.content ?? "" });
    } catch (e) {
      setError(messageOf(e));
      options.current.onSettled?.({ error: messageOf(e) });
      // Trả lại nội dung để người học không phải gõ lại.
      setDraft((current) => current || content);
    } finally {
      setPendingText(null);
      // Người học có thể đang gõ bài tập trong lúc chờ, nên không giành con trỏ của ô khác.
      const active = document.activeElement;
      if (!active || active === document.body || active.matches(":disabled")) inputRef.current?.focus();
    }
  };

  const confirmAdult = async () => {
    setError(null);
    try {
      await callApi("/api/v1/chat/adult-confirmation", { method: "POST" });
      setAdultConfirmed(true);
    } catch (e) {
      setError(messageOf(e));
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
    recognition.lang = micLang === "vi" ? "vi-VN" : "en-US";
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

  const stopMic = () => recognitionRef.current?.stop();

  const toggleAutoSpeak = () => {
    const next = !autoSpeak;
    setAutoSpeak(next);
    window.localStorage.setItem(AUTO_SPEAK_KEY, next ? "1" : "0");
    if (!next) window.speechSynthesis?.cancel();
  };

  return {
    enabled,
    canChat,
    confirmAdult,
    conversations,
    activeId,
    messages,
    hasMore,
    loading,
    pendingText,
    sending,
    draft,
    setDraft,
    error,
    listening,
    micLang,
    setMicLang,
    autoSpeak,
    scrollRef,
    inputRef,
    openConversation,
    startNew,
    loadOlder,
    send,
    remove,
    toggleMic,
    stopMic,
    toggleAutoSpeak,
    speakEnglish,
  };
}

export type ChatSession = ReturnType<typeof useChatSession>;
