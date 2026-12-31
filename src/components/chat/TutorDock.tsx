"use client";

import { ChevronDown, Loader2, MessageCircle, MessageSquarePlus, Volume2, VolumeX, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { isChatHidden } from "@/lib/chatAccess";
import {
  captureStudyContext,
  clearStudyItem,
  onOpenTutor,
  trackStudyItem,
  useStudyFocus,
} from "@/lib/studyFocus";
import { useApp } from "../providers/AppContext";
import { ChatPanel, type ChatStarter } from "./ChatPanel";
import { useChatSession } from "./useChatSession";

const HIDDEN_ON = ["/chat", "/login", "/register"];

const LESSON_PROMPTS: ChatStarter[] = [
  { label: "Giải thích dễ hiểu", text: "Giải thích phần này thật dễ hiểu giúp mình." },
  { label: "Cho thêm ví dụ", text: "Cho mình thêm vài ví dụ giống phần này, kèm nghĩa tiếng Việt." },
  { label: "Gợi ý cách làm", text: "Gợi ý cách làm giúp mình, khoan nói đáp án nhé." },
];

const GENERAL_PROMPTS: ChatStarter[] = [
  { label: "Nói chuyện tiếng Anh", text: "Hi! Can we have a short, easy chat in English?" },
  { label: "Cách học từ mới", text: "Chỉ mình cách học từ mới tiếng Anh cho nhớ lâu." },
];

/** Mỗi bài học có một đoạn chat riêng, ghi nhớ trên máy này. */
const storageKey = (userId: string, topic: string) => `engpath_tutor_${userId}_${topic}`;

type Notice = { kind: "reply" | "error"; text: string };

/** Thời gian hiện câu trả lời xem trước cạnh nút chat; sau đó chỉ còn chấm báo chưa đọc. */
const PREVIEW_MS = 12000;

/** Nút chat nổi có ở mọi trang (trừ trang Chat AI và lộ trình THPT); mở ra thành khung chat nổi trên bài học. */
export function TutorDock() {
  const { user } = useApp();
  return user ? <Dock key={user.id} userId={user.id} /> : null;
}

function Dock({ userId }: { userId: string }) {
  const pathname = usePathname();
  const { unitId } = useStudyFocus();
  const [open, setOpen] = useState(false);
  // Khung chat chỉ tải khi mở lần đầu, sau đó giữ lại để khép mở không mất tin đang gõ.
  const [everOpened, setEverOpened] = useState(false);
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState<Notice | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const available = !isChatHidden(pathname) && !HIDDEN_ON.some((path) => pathname.startsWith(path));
  const visible = available && open;
  const visibleRef = useRef(visible);
  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);

  // Mỗi bài có đoạn chat riêng, nhưng không đổi đoạn khi đang chờ hoặc chưa đọc câu trả lời.
  const pageTopic = unitId ?? "general";
  const [topic, setTopic] = useState(pageTopic);
  const heldRef = useRef(false);
  useEffect(() => {
    if (topic === pageTopic) {
      heldRef.current = false;
    } else if (sending || unread) {
      heldRef.current = true;
    } else if (!(open && heldRef.current)) {
      // Đang mở để đọc câu trả lời của bài trước thì chờ khép lại rồi mới đổi.
      heldRef.current = false;
      setTopic(pageTopic);
    }
  }, [topic, pageTopic, sending, unread, open]);

  const openDock = useCallback(() => {
    setOpen(true);
    setEverOpened(true);
    setUnread(null);
    setShowPreview(false);
  }, []);
  useEffect(() => onOpenTutor(openDock), [openDock]);

  useEffect(() => {
    if (!showPreview) return;
    const timer = window.setTimeout(() => setShowPreview(false), PREVIEW_MS);
    return () => window.clearTimeout(timer);
  }, [showPreview]);

  useEffect(() => {
    const track = (event: Event) => trackStudyItem(event.target);
    document.addEventListener("pointerdown", track);
    document.addEventListener("focusin", track);
    return () => {
      document.removeEventListener("pointerdown", track);
      document.removeEventListener("focusin", track);
    };
  }, []);

  const handleSettled = (result: { reply: string } | { error: string }) => {
    setSending(false);
    if (visibleRef.current) return;
    setUnread("error" in result ? { kind: "error", text: result.error } : { kind: "reply", text: result.reply });
    setShowPreview(true);
  };

  const status = unread
    ? unread.kind === "error"
      ? "chưa gửi được tin"
      : "có 1 tin chưa đọc"
    : sending
      ? "AI đang trả lời"
      : null;

  return (
    <>
      {available && (
        <>
          {/* Chừa chỗ cuối trang để nút nổi không che nút của bài */}
          <div className="h-16" />

          <p role="status" className="sr-only">
            {!open && status ? `Hỏi AI: ${status}` : ""}
          </p>

          {!open && unread && showPreview && (
            <div className="fixed right-4 bottom-[5.25rem] z-40 flex w-[min(300px,calc(100vw-2rem))] items-start gap-1 rounded-2xl rounded-br-md border border-slate-200 bg-white p-1.5 shadow-xl sm:right-6 sm:bottom-24">
              <button type="button" onClick={openDock} className="min-w-0 flex-1 cursor-pointer rounded-xl p-2 text-left">
                <span className={`block text-sm font-extrabold ${unread.kind === "error" ? "text-rose-700" : "text-ink"}`}>
                  {unread.kind === "error" ? "Chưa gửi được" : "AI đã trả lời"}
                </span>
                <span className="mt-0.5 line-clamp-2 text-sm text-slate-600">{unread.text}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                aria-label="Để đọc sau"
                title="Để đọc sau"
                className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {!open && (
            <button
              type="button"
              onClick={openDock}
              aria-label={status ? `Hỏi AI, ${status}` : "Hỏi AI"}
              title={status ? `Hỏi AI, ${status}` : "Hỏi AI"}
              className="fixed right-4 bottom-4 z-40 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-ink text-sun-300 shadow-lg transition hover:bg-brand-800 sm:right-6 sm:bottom-6"
            >
              {sending ? <Loader2 className="h-6 w-6 animate-spin" /> : <MessageCircle className="h-6 w-6" />}
              {unread && (
                <span className="absolute -top-1 -right-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-rose-600 text-xs font-extrabold text-white">
                  {unread.kind === "error" ? "!" : "1"}
                </span>
              )}
            </button>
          )}
        </>
      )}

      {/* Ở trang Chat AI thì gỡ khung này, trừ khi còn câu trả lời đang chờ hoặc chưa đọc */}
      {everOpened && (available || sending || unread) && (
        <DockChat
          key={topic}
          storageId={storageKey(userId, topic)}
          open={visible}
          onClose={() => setOpen(false)}
          onSending={() => setSending(true)}
          onSettled={handleSettled}
        />
      )}
    </>
  );
}

function DockChat({
  storageId,
  open,
  onClose,
  onSending,
  onSettled,
}: {
  storageId: string;
  open: boolean;
  onClose: () => void;
  onSending: () => void;
  onSettled: (result: { reply: string } | { error: string }) => void;
}) {
  const { place, item } = useStudyFocus();
  // Có câu trả lời về lúc đang khép: khi mở lại thì cuộn tới đầu câu đó thay vì cuối.
  const arrivedClosedRef = useRef(false);
  const chat = useChatSession({
    pickConversation: (conversations) => {
      const saved = window.localStorage.getItem(storageId);
      return conversations.find((c) => c.id === saved);
    },
    getStudyContext: captureStudyContext,
    onConversation: (id) => {
      if (id) window.localStorage.setItem(storageId, id);
      else window.localStorage.removeItem(storageId);
    },
    onSending,
    onSettled: (result) => {
      arrivedClosedRef.current = !open && "reply" in result;
      onSettled(result);
    },
    visible: open,
    initialMicLang: "vi",
  });
  const { canChat, loading, sending, messages, autoSpeak, inputRef, scrollRef } = chat;

  useEffect(() => {
    const box = scrollRef.current;
    if (!open || !box) return;
    const question = arrivedClosedRef.current ? [...box.querySelectorAll<HTMLElement>("[data-question]")].at(-1) : null;
    arrivedClosedRef.current = false;
    box.scrollTop = question
      ? box.scrollTop + question.getBoundingClientRect().top - box.getBoundingClientRect().top - 12
      : box.scrollHeight;
  }, [open, scrollRef]);

  useEffect(() => {
    // Trên điện thoại không tự mở bàn phím, để còn thấy bài.
    if (open && canChat && window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
  }, [open, canChat, inputRef]);

  const close = () => {
    chat.stopMic();
    window.speechSynthesis?.cancel();
    onClose();
  };

  const prompts = place ? LESSON_PROMPTS : GENERAL_PROMPTS;
  const canAsk = canChat && !loading && !sending;

  return (
    <aside
      hidden={!open}
      aria-label="Hỏi AI"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
      className="fixed inset-x-3 bottom-3 z-50 flex h-[68dvh] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl [&[hidden]]:hidden sm:right-6 sm:bottom-6 sm:left-auto sm:h-[min(600px,calc(100dvh-7rem))] sm:w-[380px]"
    >
      <header className="flex items-center gap-1 border-b border-slate-200 py-2.5 pr-2 pl-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-extrabold text-ink">Hỏi AI</h2>
          <p className="truncate text-xs text-slate-600">{place ?? "Hỏi bất cứ điều gì về tiếng Anh"}</p>
        </div>
        <IconButton label={autoSpeak ? "Tắt tự đọc câu tiếng Anh" : "Bật tự đọc câu tiếng Anh"} onClick={chat.toggleAutoSpeak} pressed={autoSpeak}>
          {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </IconButton>
        <IconButton label="Đoạn chat mới" onClick={chat.startNew} disabled={sending || messages.length === 0}>
          <MessageSquarePlus className="h-4 w-4" />
        </IconButton>
        <IconButton label="Thu nhỏ" onClick={close}>
          <ChevronDown className="h-5 w-5" />
        </IconButton>
      </header>

      <ChatPanel
        chat={chat}
        emptyTitle={place ? "Chỗ nào chưa hiểu?" : "Bạn muốn hỏi gì?"}
        emptyText={
          place
            ? "AI đang thấy bài bạn học. Bấm vào một câu hoặc một từ trong bài rồi hỏi, viết tiếng Việt cũng được."
            : "Mở một bài học rồi hỏi, AI sẽ thấy bài đó và giải thích cho bạn."
        }
        starters={[]}
        placeholder={place ? "Hỏi về bài đang học..." : "Viết câu hỏi..."}
        composerTop={
          canChat && (
            <div className="space-y-2 border-t border-slate-200 p-3">
              {item && (
                <div className="flex items-center gap-1 rounded-xl bg-sun-100 py-1 pr-1 pl-3 text-xs text-ink">
                  <span className="min-w-0 flex-1 truncate">
                    Đang hỏi về <strong>{item}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={clearStudyItem}
                    aria-label="Bỏ chọn mục này"
                    title="Bỏ chọn mục này"
                    className="cursor-pointer rounded-lg p-1.5 text-slate-600 hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
                {prompts.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    disabled={!canAsk}
                    onClick={() => void chat.send(p.text)}
                    className="btn btn-ghost btn-sm shrink-0"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )
        }
      />
    </aside>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition disabled:pointer-events-none disabled:opacity-40 ${
        pressed ? "bg-sun-300 text-ink" : "text-slate-600 hover:bg-slate-100 hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
