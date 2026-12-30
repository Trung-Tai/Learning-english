"use client";

import { useSyncExternalStore } from "react";
import type { StudyContextInput } from "@/core/interfaces/types";

/*
 * Cho khung chat AI biết người học đang xem gì.
 *
 * Trang bài học đánh dấu trên HTML:
 *   data-study-area     vùng nội dung của bài
 *   data-study-section  một phần lớn, ví dụ một bài đọc cùng các câu hỏi của nó
 *   data-study-item     một câu hỏi, một từ...; giá trị là tên ngắn để hiện trong khung chat
 * Nội dung được đọc từ màn hình đúng lúc gửi tin, nên có cả đáp án vừa chọn và phần giải thích.
 */

const SCREEN_LIMIT = 8000;
const HEAD_LIMIT = 3500; // phần đầu luôn giữ lại, thường là bài đọc
const ITEM_LIMIT = 3000;

export interface StudyFocus {
  /** Đang học ở đâu, ví dụ "Ngày 2: Từ mới · Kiểm tra nhanh"; null nếu không ở trang bài học. */
  place: string | null;
  /** Mã bài đang mở, để mỗi bài có một đoạn chat riêng. */
  unitId: string | null;
  item: string | null;
}

const EMPTY: StudyFocus = { place: null, unitId: null, item: null };
let focus: StudyFocus = EMPTY;
let itemElement: HTMLElement | null = null;
const listeners = new Set<() => void>();
const openListeners = new Set<() => void>();

function update(next: StudyFocus) {
  if (next.place === focus.place && next.unitId === focus.unitId && next.item === focus.item) return;
  focus = next;
  listeners.forEach((notify) => notify());
}

export function setStudyPlace(place: string | null, unitId: string | null): void {
  itemElement = null;
  update({ place, unitId, item: null });
}

/** Ghi nhớ câu hoặc từ người học vừa chạm vào. */
export function trackStudyItem(target: EventTarget | null): void {
  if (!(target instanceof Element)) return;
  const element = target.closest<HTMLElement>("[data-study-item]");
  if (!element) return;
  itemElement = element;
  update({ ...focus, item: element.dataset.studyItem || null });
}

export function clearStudyItem(): void {
  itemElement = null;
  update({ ...focus, item: null });
}

export function useStudyFocus(): StudyFocus {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => focus,
    () => EMPTY
  );
}

export function openTutor(): void {
  openListeners.forEach((open) => open());
}

export function onOpenTutor(open: () => void): () => void {
  openListeners.add(open);
  return () => openListeners.delete(open);
}

function readText(element: HTMLElement): string {
  const typed = [...element.querySelectorAll<HTMLInputElement>("input[type=text]")]
    .filter((input) => input.offsetParent && input.value.trim())
    .map((input) => `[Người học đã gõ: ${input.value.trim()}]`);
  return [element.innerText.replace(/\n{3,}/g, "\n\n").trim(), ...typed].join("\n");
}

/** Mục đang nằm gần đầu màn hình nhất, dùng khi người học chưa chạm vào mục nào. */
function firstVisibleItem(area: HTMLElement): HTMLElement | null {
  return (
    [...area.querySelectorAll<HTMLElement>("[data-study-item]")].find(
      (el) => el.offsetParent && el.getBoundingClientRect().bottom > 160
    ) ?? null
  );
}

/** Chụp lại nội dung đang học để gửi kèm câu hỏi; undefined nếu không ở trang bài học. */
export function captureStudyContext(): StudyContextInput | undefined {
  const area = document.querySelector<HTMLElement>("[data-study-area]");
  if (!area || !focus.place) return undefined;

  const touched = itemElement?.isConnected && itemElement.offsetParent ? itemElement : null;
  const around = touched ?? firstVisibleItem(area);

  let screen = readText(area);
  if (screen.length > SCREEN_LIMIT) {
    screen = readText(around?.closest<HTMLElement>("[data-study-section]") ?? area);
  }
  if (screen.length > SCREEN_LIMIT) {
    const rest = SCREEN_LIMIT - HEAD_LIMIT - 10;
    const marker = around ? around.innerText.slice(0, 60) : "";
    const at = marker ? screen.indexOf(marker) : 0;
    const from = Math.max(HEAD_LIMIT, at - rest / 3);
    screen = `${screen.slice(0, HEAD_LIMIT)}\n[...]\n${screen.slice(from, from + rest)}`;
  }

  return {
    place: focus.place.slice(0, 200),
    screen: screen.slice(0, SCREEN_LIMIT),
    item: touched ? readText(touched).slice(0, ITEM_LIMIT) : undefined,
  };
}
