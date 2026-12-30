import type {
  ExamPracticeData,
  ExerciseItem,
  LessonSection,
  StudyDay,
  StudyStep,
  SupportWord,
  UnitPayload,
  VocabCard,
} from "../interfaces/lesson";

/*
 * Chia một bài học thành các ngày khoảng 20 phút.
 * Từ cần biết luôn được học cùng ngày hoặc trước ngày có câu dùng từ đó.
 */

// Số phút ước tính cho từng việc.
const CARD = 2; // học một từ chính và kiểm tra lại
const WORD = 0.4; // xem qua một từ cần biết
const EXERCISE = 1.2;
const QUESTION = 1.25; // một câu trong đề
const DIALOGUE = 5;
const GRAMMAR = 8;

const DAY_CAP = 20;
/** Quá mức này trong một phần đề thì học từ trước ở những ngày riêng. */
const MAX_WORDS_WITH_EXAM = 25;
const WORDS_PER_PREP_DAY = 30;
const QUIZ_SIZE = 10;

const EXAM_PARTS: Array<{ key: keyof ExamPracticeData; label: string }> = [
  { key: "noticeCloze", label: "Điền từ vào thông báo" },
  { key: "leafletCloze", label: "Điền từ vào tờ rơi" },
  { key: "arrangement", label: "Sắp xếp câu" },
  { key: "clozeText", label: "Điền cụm từ vào đoạn văn" },
  { key: "readingShort", label: "Đọc hiểu bài ngắn" },
  { key: "readingLong", label: "Đọc hiểu bài dài" },
];

interface Item<T> {
  value: T;
  text: string;
  words: SupportWord[];
  cost: number;
}

const roundMinutes = (minutes: number) => Math.max(10, Math.round(minutes / 5) * 5);
const wordCost = (words: SupportWord[]) => words.length * WORD;

/** Gắn mỗi từ cần biết vào mục đầu tiên có câu chứa từ đó. */
function attachWords<T>(items: Item<T>[], words: SupportWord[]): Item<T>[] {
  for (const word of words) {
    const pattern = new RegExp(`\\b${word.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i");
    const target =
      items.find((item) => item.text.includes(word.exampleEn)) ??
      items.find((item) => pattern.test(item.text)) ??
      items[0];
    target.words.push(word);
    target.cost += WORD;
  }
  return items;
}

/** Chia đều theo thời lượng, giữ nguyên thứ tự. */
function splitByCost<T>(items: Item<T>[], cap = DAY_CAP): Item<T>[][] {
  let remaining = items.reduce((sum, item) => sum + item.cost, 0);
  let groupsLeft = Math.max(1, Math.min(items.length, Math.ceil(remaining / cap)));
  const groups: Item<T>[][] = [];
  let current: Item<T>[] = [];
  let currentCost = 0;
  items.forEach((item, index) => {
    const target = (remaining + currentCost) / groupsLeft;
    const mustSplit = items.length - index < groupsLeft; // còn vừa đủ mục cho các ngày sau
    if (current.length > 0 && groupsLeft > 1 && (mustSplit || currentCost + item.cost / 2 > target)) {
      groups.push(current);
      current = [];
      currentCost = 0;
      groupsLeft -= 1;
    }
    current.push(item);
    currentCost += item.cost;
    remaining -= item.cost;
  });
  if (current.length > 0) groups.push(current);
  return groups;
}

function chunk<T>(items: T[], size: number): T[][] {
  const count = Math.ceil(items.length / size);
  return Array.from({ length: count }, (_, i) =>
    items.slice(Math.round((i * items.length) / count), Math.round(((i + 1) * items.length) / count))
  );
}

interface QuizWord {
  word: string;
  pos: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi?: string;
}

const fromCard = (c: VocabCard): QuizWord => ({ ...c });
const fromSupport = (w: SupportWord): QuizWord => ({ ...w, pos: w.partOfSpeech });

/** Câu hỏi chọn nghĩa; ưu tiên đáp án nhiễu cùng từ loại. Cùng dữ liệu luôn ra cùng một đề. */
function buildQuiz(idPrefix: string, words: QuizWord[], pool: QuizWord[]): ExerciseItem[] {
  return words.flatMap((word, index) => {
    const seen = new Set([word.meaningVi]);
    const rotated = [...pool.slice(index + 1), ...pool.slice(0, index + 1)];
    const distractors = [...rotated.filter((w) => w.pos === word.pos), ...rotated.filter((w) => w.pos !== word.pos)]
      .filter((w) => w.word !== word.word && !seen.has(w.meaningVi) && seen.add(w.meaningVi))
      .slice(0, 3);
    if (distractors.length < 3) return [];

    const answerIndex = (index * 3 + word.word.length) % 4;
    const choices = [...distractors];
    choices.splice(answerIndex, 0, word);
    const hasBlank = word.exampleEn.includes("__");
    return [
      {
        id: `${idPrefix}-${index + 1}`,
        type: "multiple_choice",
        question: `“${word.word}” nghĩa là gì?`,
        options: choices.map((w) => w.meaningVi),
        answerIndex,
        sentenceCompleted: hasBlank ? undefined : word.exampleEn,
        sentenceVi: hasBlank ? undefined : word.exampleVi,
        explanationVi: `“${word.word}” là ${word.meaningVi}.`,
        whyWrong: Object.fromEntries(
          choices.flatMap((w, i) => (i === answerIndex ? [] : [[String(i), `Đây là nghĩa của “${w.word}”.`]]))
        ),
      },
    ];
  });
}

function pickEvenly<T>(items: T[], count: number): T[] {
  if (items.length <= count) return items;
  return Array.from({ length: count }, (_, i) => items[Math.floor((i * items.length) / count)]);
}

function exerciseText(ex: ExerciseItem): string {
  return [
    ex.question,
    ex.sentenceCompleted,
    ex.answerSentence,
    ...(ex.options ?? []),
    ...(ex.pairs ?? []).flatMap((p) => [p.left, p.right, p.exampleEn]),
  ]
    .filter(Boolean)
    .join("\n");
}

const supportStep = (words: SupportWord[]): StudyStep[] =>
  words.length > 0 ? [{ kind: "support", label: "Từ cần biết", words }] : [];

export function planUnitDays(unit: UnitPayload): StudyDay[] {
  const days: StudyDay[] = [];
  const support = unit.supportVocabulary ?? [];
  const bySection = (section: LessonSection) => support.filter((w) => w.section === section);

  // 1. Từ vựng: mỗi ngày vài từ chính, kèm từ cần biết trong câu ví dụ, rồi kiểm tra nhanh.
  const cards = unit.vocabulary ?? [];
  const exercises = unit.vocabularyExercises ?? [];
  if (cards.length > 0) {
    const cardItems: Item<VocabCard>[] = cards.map((card) => ({
      value: card,
      text: [card.exampleEn, ...(card.collocations ?? [])].join("\n"),
      words: [],
      cost: CARD,
    }));
    const exerciseItems: Item<ExerciseItem>[] = exercises.map((ex) => ({
      value: ex,
      text: exerciseText(ex),
      words: [],
      cost: EXERCISE,
    }));
    attachWords<VocabCard | ExerciseItem>([...cardItems, ...exerciseItems], bySection("vocabulary"));

    const groups = splitByCost(cardItems);
    const pool = cards.map(fromCard);
    groups.forEach((group, i) => {
      const dayCards = group.map((item) => item.value);
      const words = group.flatMap((item) => item.words);
      const key = `v${i + 1}`;
      days.push({
        key,
        title: groups.length > 1 ? `Từ mới, phần ${i + 1}` : "Từ mới",
        summary: dayCards.map((card) => card.word).join(", "),
        minutes: roundMinutes(dayCards.length * CARD + wordCost(words)),
        steps: [
          { kind: "vocab", label: `${dayCards.length} từ mới`, cards: dayCards },
          ...supportStep(words),
          {
            kind: "quiz",
            label: "Kiểm tra nhanh",
            exercises: buildQuiz(`${unit.unitId}-${key}`, dayCards.map(fromCard), pool),
          },
        ],
      });
    });

    if (exercises.length > 0) {
      const practice = splitByCost(exerciseItems);
      practice.forEach((group, i) => {
        const words = group.flatMap((item) => item.words);
        days.push({
          key: `p${i + 1}`,
          title: practice.length > 1 ? `Bài tập từ vựng, phần ${i + 1}` : "Bài tập từ vựng",
          minutes: roundMinutes(group.reduce((sum, item) => sum + item.cost, 0)),
          steps: [
            ...supportStep(words),
            { kind: "exercises", label: `${group.length} bài tập`, section: "vocab", exercises: group.map((g) => g.value) },
          ],
        });
      });
    }
  }

  // 2. Ngữ pháp
  if (unit.grammar) {
    const words = bySection("grammar");
    const drills = unit.grammar.exercises ?? [];
    days.push({
      key: "g1",
      title: "Ngữ pháp",
      summary: unit.grammar.title,
      minutes: roundMinutes(GRAMMAR + wordCost(words) + drills.length * EXERCISE),
      steps: [
        ...supportStep(words),
        { kind: "grammar", label: "Bài giảng", grammar: unit.grammar },
        ...(drills.length > 0
          ? [{ kind: "exercises" as const, label: `${drills.length} bài tập`, section: "grammar" as const, exercises: drills }]
          : []),
      ],
    });
  }

  // 3. Luyện nói
  const dialogues = unit.speaking?.dialogues ?? [];
  if (dialogues.length > 0) {
    const words = bySection("speaking");
    days.push({
      key: "s1",
      title: "Luyện nói",
      summary: dialogues.map((d) => d.title).join(", "),
      minutes: roundMinutes(dialogues.length * DIALOGUE + wordCost(words)),
      steps: [...supportStep(words), { kind: "speaking", label: `${dialogues.length} hội thoại`, dialogues }],
    });
  }

  // 4. Luyện đề
  if (unit.examPractice) days.push(...planExamDays(unit, unit.examPractice, bySection("exam")));

  return days;
}

function planExamDays(unit: UnitPayload, exam: ExamPracticeData, support: SupportWord[]): StudyDay[] {
  const days: StudyDay[] = [];
  const parts = EXAM_PARTS.filter(({ key }) => exam[key]);
  const isFullTest = parts.length === EXAM_PARTS.length;

  const items: Item<{ key: keyof ExamPracticeData; label: string }>[] = parts.map((part) => {
    const section = exam[part.key]!;
    const count = "questions" in section ? section.questions.length : section.items.length;
    const text =
      "questions" in section
        ? [section.passage, ...section.questions.flatMap((q) => [q.question, q.sentenceCompleted, ...q.options])]
        : section.items.flatMap((item) => Object.values(item.sentences));
    return { value: part, text: text.filter(Boolean).join("\n"), words: [], cost: count * QUESTION };
  });
  attachWords(items, support);

  // Đề đầy đủ: làm thử như thi thật trước, các ngày sau chữa từng phần.
  if (isFullTest) {
    days.push({
      key: "mock",
      title: "Làm trọn đề 40 câu",
      minutes: 50,
      steps: [{ kind: "exam", label: "Đề 40 câu", exam, isFullTest: true }],
    });
  }

  for (const { value: part, words } of items) {
    const section = exam[part.key]!;
    const count = "questions" in section ? section.questions.length : section.items.length;
    const needsPrep = words.length > MAX_WORDS_WITH_EXAM;

    if (needsPrep) {
      const groups = chunk(words, WORDS_PER_PREP_DAY);
      const pool = words.map(fromSupport);
      groups.forEach((group, i) => {
        const key = `${part.key}-w${i + 1}`;
        days.push({
          key,
          title: `Học từ trước: ${part.label}${groups.length > 1 ? `, phần ${i + 1}` : ""}`,
          minutes: roundMinutes(wordCost(group) + QUIZ_SIZE * 0.6),
          steps: [
            ...supportStep(group),
            {
              kind: "quiz",
              label: "Kiểm tra nhanh",
              exercises: buildQuiz(`${unit.unitId}-${key}`, pickEvenly(group, QUIZ_SIZE).map(fromSupport), pool),
            },
          ],
        });
      });
    }

    days.push({
      key: part.key,
      title: `${isFullTest ? "Chữa đề" : "Luyện đề"}: ${part.label}`,
      // Đọc bài và xem giải thích mất thêm khoảng 5 phút ngoài thời gian trả lời.
      minutes: roundMinutes(count * QUESTION + 5 + (needsPrep ? 0 : wordCost(words))),
      steps: [
        ...(needsPrep ? [] : supportStep(words)),
        { kind: "exam", label: `${count} câu`, exam: { [part.key]: section }, isFullTest: false },
      ],
    });
  }
  return days;
}
