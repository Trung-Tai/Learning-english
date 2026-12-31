// Trình duyệt không cho biết giọng nam hay nữ, chỉ có tên, nên phải nhận ra qua tên.
const FEMALE =
  /\b(aria|ava|emma|jenny|michelle|nancy|sara|jane|zira|samantha|allison|susan|zoe|joelle|nicky|karen|moira|tessa|sonia|libby|maisie|hazel|kate|serena|martha|catherine|natasha|clara|neerja|heera|female)\b/i;
const MALE =
  /\b(david|mark|guy|andrew|brian|christopher|eric|roger|steffan|tony|davis|jason|alex|fred|tom|aaron|evan|nathan|daniel|george|ryan|thomas|oliver|arthur|james|william|liam|ravi|prabhat|rishi|male)\b/i;

const isUs = (v: SpeechSynthesisVoice) => /^en[-_]US/i.test(v.lang);
// "Google US English" của Chrome là giọng nữ dù tên không ghi.
const isGoogleUs = (v: SpeechSynthesisVoice) => v.name === "Google US English";
const isFemale = (v: SpeechSynthesisVoice) => isGoogleUs(v) || FEMALE.test(v.name);

/** Chọn giọng nữ đọc tiếng Anh nghe tự nhiên nhất có trên máy; không có thì tránh giọng nam nếu được. */
export function pickEnglishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const english = voices.filter((v) => /^en/i.test(v.lang));
  const rules: Array<(v: SpeechSynthesisVoice) => boolean> = [
    (v) => isUs(v) && isFemale(v) && v.name.includes("Natural"),
    isGoogleUs,
    (v) => isUs(v) && isFemale(v),
    isFemale,
    (v) => isUs(v) && !MALE.test(v.name),
    isUs,
    () => true,
  ];
  for (const rule of rules) {
    const voice = english.find(rule);
    if (voice) return voice;
  }
  return undefined;
}

/** Giọng Google của Chrome hay bị ngắt khi đọc quá khoảng 15 giây, nên đoạn dài được đọc từng câu. */
export function splitForSpeech(text: string): string[] {
  if (text.length <= 150) return [text];
  return text.match(/[^.!?]+(?:[.!?]+["'”’)]*|$)\s*/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
}
