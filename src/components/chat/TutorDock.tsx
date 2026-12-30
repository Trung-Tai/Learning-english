"use client";

import { MessageCircle, MessageSquarePlus, Volume2, VolumeX, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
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

/** Nút chat nổi có ở mọi trang (trừ trang Chat AI); mở ra thành khung chat bên cạnh bài học. */
export function TutorDock() {
  const pathname = usePathname();
  const { user } = useApp();
  const { unitId } = useStudyFocus();
  const [open, setOpen] = useState(false);
  // Khung chat chỉ tải khi mở lần đầu, sau đó giữ lại để đóng mở không mất tin đang gõ.
  const [everOpened, setEverOpened] = useState(false);

  const available = Boolean(user) && !HIDDEN_ON.some((path) => pathname.startsWith(path));
  const visible = available && open;

  useEffect(
    () =>
      onOpenTutor(() => {
        setOpen(true);
        setEverOpened(true);
      }),
    []
  );

  useEffect(() => {
    const track = (event: Event) => trackStudyItem(event.target);
    document.addEventListener("pointerdown", track);
    document.addEventListener("focusin", track);
    return () => {
      document.removeEventListener("pointerdown", track);
      document.removeEventListener("focusin", track);
    };
  }, []);

  // Trên màn hình rộng, trang co lại để khung chat không che bài (xem globals.css).
  useEffect(() => {
    document.documentElement.toggleAttribute("data-tutor-open", visible);
    return () => document.documentElement.removeAttribute("data-tutor-open");
  }, [visible]);

  if (!available || !user) return null;

  return (
    <>
      {/* Chừa chỗ cuối trang để nút nổi không che nút của bài */}
      <div className="h-16" />
      {!open && (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setEverOpened(true);
          }}
          aria-label="Hỏi AI"
          title="Hỏi AI"
          className="fixed right-4 bottom-4 z-40 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-ink text-sun-300 shadow-lg transition hover:bg-brand-800 sm:right-6 sm:bottom-6"
        >
          <MessageCircle className="h-6 w-6" />
        </button>
      )}
      {everOpened && (
        <DockChat
          key={`${user.id}:${unitId ?? "general"}`}
          storageId={storageKey(user.id, unitId ?? "general")}
          open={open}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function DockChat({ storageId, open, onClose }: { storageId: string; open: boolean; onClose: () => void }) {
  const { place, item } = useStudyFocus();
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
    initialMicLang: "vi",
  });
  const { enabled, loading, sending, messages, autoSpeak, inputRef, scrollRef } = chat;

  useEffect(() => {
    if (!open) return;
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    // Trên điện thoại không tự mở bàn phím, để còn thấy bài.
    if (enabled && window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  }, [open, enabled, inputRef, scrollRef]);

  const close = () => {
    chat.stopMic();
    window.speechSynthesis?.cancel();
    onClose();
  };

  const prompts = place ? LESSON_PROMPTS : GENERAL_PROMPTS;
  const canAsk = Boolean(enabled) && !loading && !sending;

  return (
    <aside
      hidden={!open}
      aria-label="Hỏi AI"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
      className="fixed inset-x-0 bottom-0 z-50 flex h-[72dvh] flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl [&[hidden]]:hidden sm:inset-x-auto sm:right-4 sm:bottom-4 sm:h-[min(640px,calc(100dvh-2rem))] sm:w-[400px] sm:rounded-3xl lg:top-0 lg:right-0 lg:bottom-0 lg:h-auto lg:rounded-none lg:border-y-0 lg:border-r-0 lg:shadow-none"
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
        <IconButton label="Đóng" onClick={close}>
          <X className="h-5 w-5" />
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
          enabled && (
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
  children: React.ReactNode;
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
