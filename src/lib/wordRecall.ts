/** Bỏ qua hoa thường, khoảng trắng thừa, dấu nháy cong và dấu câu ở cuối khi so từ người học gõ. */
function normalize(value: string): string {
  return value
    .normalize("NFC")
    .replace(/[’‘`]/g, "'")
    .replace(/[\s.,!?;:]+$/, "")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function isSameWord(typed: string, word: string): boolean {
  return normalize(typed) === normalize(word);
}

/** Tách câu ví dụ quanh từ cần điền; null nếu từ không xuất hiện y nguyên (ví dụ đã chia thì). */
export function splitAtWord(sentence: string, word: string): string[] | null {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = sentence.split(new RegExp(`(?<![\\p{L}'-])${escaped}(?![\\p{L}'-])`, "iu"));
  return parts.length > 1 ? parts : null;
}

/** "give up" -> "g___ u_" */
export function maskWord(word: string): string {
  return word.replace(/[^\s-]+/g, (part) => part[0] + "_".repeat(part.length - 1));
}
