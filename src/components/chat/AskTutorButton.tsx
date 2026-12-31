"use client";

import { MessageCircleQuestion } from "lucide-react";
import { usePathname } from "next/navigation";
import { isChatHidden } from "@/lib/chatAccess";
import { openTutor } from "@/lib/studyFocus";

/** Đặt trong phần tử có data-study-item: bấm vào thì khung chat biết đang hỏi về mục đó. */
export function AskTutorButton() {
  if (isChatHidden(usePathname())) return null;
  return (
    <button
      type="button"
      onClick={openTutor}
      className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold text-brand-700 hover:bg-brand-50"
    >
      <MessageCircleQuestion className="h-3.5 w-3.5" />
      Hỏi AI
    </button>
  );
}
