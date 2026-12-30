import type { TrackId } from "./types";

export interface VocabCard {
  id: string;
  word: string;
  ipa: string;
  pos: string;
  level: string;
  meaningVi: string;
  pastForm?: string;
  pastParticiple?: string;
  wordFamily?: string[];
  collocations?: string[];
  exampleEn: string;
  exampleVi: string;
}

/** Một từ đã thuộc cần ôn lại, kèm bài chứa từ đó. */
export interface ReviewWord {
  unitId: string;
  card: VocabCard;
}

export interface ReviewRound {
  /** Tổng số từ đã thuộc của lộ trình. */
  total: number;
  words: ReviewWord[];
}

export type LessonSection = "vocabulary" | "grammar" | "speaking" | "exam";

export interface SupportWord {
  word: string;
  ipa: string;
  partOfSpeech: string;
  meaningVi: string;
  pastForm?: string;
  /** Phần của bài mà từ này xuất hiện lần đầu. */
  section: LessonSection;
  exampleEn: string;
  exampleVi?: string;
}

export interface MatchingPair {
  left: string;
  right: string;
  meaningVi: string;
  exampleEn: string;
}

export interface ExerciseItem {
  id: string;
  type: string;
  question?: string;
  instruction?: string;
  promptVi?: string;
  hintFirstLetter?: string;
  options?: string[];
  answerIndex?: number;
  answer?: string;
  acceptVariants?: string[];
  scrambledWords?: string[];
  answerSentence?: string;
  pairs?: MatchingPair[];
  sentenceCompleted?: string;
  sentenceVi?: string;
  explanationVi?: string;
  whyWrong?: Record<string, string>;
}

export interface GrammarBlock {
  id: string;
  title: string;
  summary: string;
  tenses?: Array<{
    name: string;
    formulas: Record<string, string>;
    signals?: string[];
    whenToUse?: Array<{ situation: string; en: string; vi: string }>;
  }>;
  whenToUse?: Array<{ type: string; rule: string; exampleEn: string; exampleVi: string }>;
  whenNotToUse?: Array<{
    rule: string;
    explanation?: string;
    verbs?: string[];
    wrong: string;
    right: string;
  }>;
  exercises?: ExerciseItem[];
}

export interface Dialogue {
  id: string;
  title: string;
  context: string;
  turns: Array<{ speaker: string; en: string; vi: string; pronunciationTip?: string }>;
  roleplayChallenge?: { promptVi: string; suggestedPattern: string };
}

export interface ExamQuestion {
  number: number;
  skill?: string;
  question?: string;
  options: string[];
  answerIndex: number;
  sentenceCompleted?: string;
  sentenceVi?: string;
  evidenceQuote?: string;
  explanationVi: string;
  whyWrong?: Record<string, string>;
}

export interface ClozeSection {
  title: string;
  passage: string;
  questions: ExamQuestion[];
}

export interface ArrangementItem {
  id: string;
  number?: number;
  instruction: string;
  sentences: Record<string, string>;
  options: string[];
  answerIndex: number;
  explanationVi: string;
}

export interface ExamPracticeData {
  noticeCloze?: ClozeSection;
  leafletCloze?: ClozeSection;
  clozeText?: ClozeSection;
  arrangement?: {
    title: string;
    items: ArrangementItem[];
  };
  readingShort?: ClozeSection;
  readingLong?: ClozeSection;
}

export interface UnitPayload {
  unitId: string;
  track: TrackId;
  level: string | number;
  targetScore?: string;
  cefr?: string;
  title: string;
  learningGoal?: string;
  estimatedMinutes?: number;
  vocabulary?: VocabCard[];
  supportVocabulary?: SupportWord[];
  vocabularyExercises?: ExerciseItem[];
  grammar?: GrammarBlock;
  speaking?: { dialogues: Dialogue[] };
  examPractice?: ExamPracticeData;
}

/** Một bước trong ngày học, làm lần lượt từ trên xuống. */
export type StudyStep =
  | { kind: "vocab"; label: string; cards: VocabCard[] }
  | { kind: "support"; label: string; words: SupportWord[] }
  | { kind: "quiz"; label: string; exercises: ExerciseItem[] }
  | { kind: "exercises"; label: string; section: "vocab" | "grammar"; exercises: ExerciseItem[] }
  | { kind: "grammar"; label: string; grammar: GrammarBlock }
  | { kind: "speaking"; label: string; dialogues: Dialogue[] }
  | { kind: "exam"; label: string; exam: ExamPracticeData; isFullTest: boolean };

export interface StudyDay {
  /** Mã ổn định trong một bài, dùng để lưu tiến độ; không đổi khi thêm bài khác vào lộ trình. */
  key: string;
  title: string;
  /** Nội dung cụ thể, ví dụ các từ sẽ học. */
  summary?: string;
  minutes: number;
  steps: StudyStep[];
}

export interface PlanDay {
  number: number;
  key: string;
  title: string;
  summary?: string;
  minutes: number;
  steps: string[];
}

export interface PlanUnit {
  id: string;
  title: string;
  level: string;
  days: PlanDay[];
}

export interface PlanStage {
  number: number;
  title: string;
  note: string | null;
  units: PlanUnit[];
}

/** Lộ trình từng ngày của một track, đã đánh số ngày liên tục từ 1. */
export interface StudyPlan {
  track: TrackId;
  totalDays: number;
  stages: PlanStage[];
}

export interface StudyDayPage {
  track: TrackId;
  number: number;
  totalDays: number;
  unitId: string;
  unitTitle: string;
  /** Mọi từ chính của cả bài, để lưu "đã thuộc" không làm mất từ của ngày khác. */
  unitVocabIds: string[];
  /** Mã mọi ngày của bài, để biết khi nào học xong cả bài. */
  unitDayKeys: string[];
  day: StudyDay;
}
