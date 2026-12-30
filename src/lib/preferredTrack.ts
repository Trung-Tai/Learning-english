import type { TrackId } from "@/core/interfaces/types";

const KEY = "engpath_track";

/** Lộ trình người học chọn gần nhất trên máy này. */
export function readPreferredTrack(): TrackId | null {
  const value = window.localStorage.getItem(KEY);
  return value === "worker_fast_track" || value === "thpt_8plus" ? value : null;
}

export function savePreferredTrack(track: TrackId): void {
  window.localStorage.setItem(KEY, track);
}
