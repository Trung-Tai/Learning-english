"use client";

import { MessageSquarePlus, Trash2, Volume2, VolumeX } from "lucide-react";
import { ChatPanel, type ChatStarter } from "./ChatPanel";
import { useChatSession } from "./useChatSession";

const STARTERS: ChatStarter[] = [
  { label: "Giới thiệu bản thân", text: "Hi! Can we practise introducing ourselves? I am a beginner." },
  { label: "Phỏng vấn xin việc", text: "Let's role-play a job interview. You are the interviewer." },
  { label: "Đặt phòng khách sạn", text: "Let's role-play at a hotel. You are the receptionist and I am a guest." },
  { label: "Giải thích ngữ pháp", text: "Giải thích giúp mình khi nào dùng thì hiện tại hoàn thành, kèm ví dụ dễ hiểu." },
];

export function ChatRoom() {
  const chat = useChatSession({ pickConversation: (conversations) => conversations[0] });
  const { conversations, activeId, sending, autoSpeak, openConversation, startNew, remove, toggleAutoSpeak } = chat;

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

        <ChatPanel
          chat={chat}
          emptyTitle="Hôm nay mình nói chuyện gì?"
          emptyText="Gõ hoặc bấm mic để nói. Bí từ thì cứ viết tiếng Việt, AI sẽ chỉ cách nói bằng tiếng Anh."
          starters={STARTERS}
          placeholder="Viết tiếng Anh ở đây..."
        />
      </section>
    </div>
  );
}
