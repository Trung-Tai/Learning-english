// Tìm những từ tiếng Anh có trong bài học mà người học chưa được dạy.

const words = (text) => new Set(text.trim().split(/\s+/));

// Từ nền: không yêu cầu có trong danh sách từ của bài.
const BASIC = words(`
  an the this that these those you he she it we they me him her us them my your his its our their
  mine yours hers ours theirs myself yourself himself herself itself ourselves themselves am is are
  was were be been being do does did done doing have has had having will would can could may might
  must shall should not no yes and or but so because if when while than as of in on at to for from
  with by about into up down out off over after before again then there here now very too also just
  only who what where which why how whose whom all any some each every both many much more most few
  little lot lots other another one two three four five six seven eight nine ten eleven twelve
  fifteen twenty thirty forty fifty hundred thousand million first second third monday tuesday
  wednesday thursday friday saturday sunday january february march april june july august september
  october november december pm oh ok okay hi hello dear don didn doesn isn aren wasn weren won
  wouldn couldn hasn haven let english vietnamese
`);

// Tên riêng, tên ứng dụng, ký hiệu ngữ pháp.
const NAMES = words(`
  vietnam viet nam ha noi hanoi da nang japan singapore tokyo england new york linh hoa lan minh
  tuan tran anna tanaka emma tom mai trang facebook google drive excel hoi cuc phuong anh seoul
  cheonggyecheon dan bau doc qa vnd ac vr brown sun mr mrs ms ii iii iv th etc abc com sv ing ed vs
  re ll ve doanh thu
`);

const IRREGULAR = {
  went: "go", gone: "go", goes: "go", came: "come", sent: "send", made: "make",
  got: "get", gotten: "get", took: "take", taken: "take", gave: "give", given: "give",
  saw: "see", seen: "see", said: "say", told: "tell", thought: "think", bought: "buy",
  brought: "bring", met: "meet", left: "leave", felt: "feel", kept: "keep", held: "hold",
  found: "find", knew: "know", known: "know", wrote: "write", written: "write", spoke: "speak",
  spoken: "speak", built: "build", paid: "pay", sold: "sell", taught: "teach", learnt: "learn",
  forgot: "forget", forgotten: "forget", began: "begin", begun: "begin", broke: "break", broken: "break",
  chose: "choose", chosen: "choose", ran: "run", sat: "sit", slept: "sleep", spent: "spend",
  stood: "stand", understood: "understand", won: "win", lost: "lose", ate: "eat", eaten: "eat",
  drank: "drink", drove: "drive", flew: "fly", grew: "grow", grown: "grow", heard: "hear",
  hid: "hide", led: "lead", lent: "lend", meant: "mean", read: "read", rode: "ride",
  rang: "ring", rose: "rise", risen: "rise", sang: "sing", sung: "sing", swam: "swim",
  threw: "throw", thrown: "throw", woke: "wake", wore: "wear", worn: "wear", hung: "hang",
  children: "child", people: "person", men: "man", women: "woman", feet: "foot", lives: "life",
  better: "good", best: "good", worse: "bad", worst: "bad", less: "little", least: "little", analyses: "analysis", fell: "fall", fallen: "fall", shown: "show", cities: "city" };

// Có đuôi giống biến thể (-er, -ly, -ing...) nhưng là từ độc lập.
const STANDALONE = words("career apply number rather during supply early reply later summer dinner matter water paper offer corner ever only evening meeting");

const SUFFIX_RULES = [
  [/ies$/, "y"], [/es$/, ""], [/es$/, "e"], [/s$/, ""],
  [/ied$/, "y"], [/ed$/, ""], [/ed$/, "e"], [/(.)\1ed$/, "$1"],
  [/ing$/, ""], [/ing$/, "e"], [/(.)\1ing$/, "$1"],
  [/ier$/, "y"], [/er$/, ""], [/er$/, "e"], [/(.)\1er$/, "$1"],
  [/iest$/, "y"], [/est$/, ""], [/est$/, "e"], [/(.)\1est$/, "$1"],
  [/ly$/, ""], [/ily$/, "y"],
];

const VIETNAMESE = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

const tokens = (text) =>
  text
    .replace(/’/g, "'")
    .split(/[^A-Za-z']+/)
    .map((t) => t.toLowerCase().replace(/'.*$/, ""))
    .filter((t) => t.length > 1);

function baseForms(word) {
  if (STANDALONE.has(word)) return [word];
  const forms = [word];
  if (IRREGULAR[word]) forms.push(IRREGULAR[word]);
  for (const [pattern, replacement] of SUFFIX_RULES) {
    if (pattern.test(word)) forms.push(word.replace(pattern, replacement));
  }
  return forms;
}

/** Mọi đoạn tiếng Anh mà người học phải đọc trong một bài. */
function lessonTexts(unit) {
  const exercises = [...(unit.vocabularyExercises ?? []), ...(unit.grammar?.exercises ?? [])];
  const exam = Object.values(unit.examPractice ?? {});
  const questions = exam.flatMap((s) => s.questions ?? []);
  const texts = [
    ...(unit.vocabulary ?? []).flatMap((v) => [v.exampleEn, ...(v.collocations ?? [])]),
    ...exercises.flatMap((e) => [e.question, e.sentenceCompleted, e.answerSentence, ...(e.options ?? [])]),
    ...exercises.flatMap((e) => (e.pairs ?? []).flatMap((p) => [p.left, p.right, p.exampleEn])),
    ...(unit.grammar?.tenses ?? []).flatMap((t) => [...(t.signals ?? []), ...(t.whenToUse ?? []).map((w) => w.en)]),
    ...(unit.grammar?.whenToUse ?? []).map((w) => w.exampleEn),
    ...(unit.grammar?.whenNotToUse ?? []).flatMap((w) => [w.wrong, w.right, ...(w.verbs ?? [])]),
    ...(unit.speaking?.dialogues ?? []).flatMap((d) => [
      ...d.turns.map((t) => t.en),
      d.roleplayChallenge?.suggestedPattern,
    ]),
    ...exam.map((s) => s.passage),
    ...questions.flatMap((q) => [q.question, q.sentenceCompleted, ...(q.options ?? [])]),
    ...exam.flatMap((s) => s.items ?? []).flatMap((i) => Object.values(i.sentences)),
  ];
  return texts.filter((t) => t && !VIETNAMESE.test(t));
}

/** Tạo bộ kiểm tra cho một lộ trình; gọi lần lượt theo thứ tự bài vì từ đã dạy được cộng dồn. */
export function createCoverageChecker() {
  const taught = new Set();
  return function findUntaughtWords(unit) {
    for (const card of [...(unit.vocabulary ?? []), ...(unit.supportVocabulary ?? [])]) {
      const family = (card.wordFamily ?? []).map((w) => w.replace(/\(.*?\)/g, ""));
      for (const form of [card.word, card.pastForm, card.pastParticiple, ...family]) {
        if (form) tokens(form).forEach((t) => taught.add(t));
      }
    }
    const missing = new Set();
    for (const token of lessonTexts(unit).flatMap(tokens)) {
      if (!baseForms(token).some((f) => BASIC.has(f) || NAMES.has(f) || taught.has(f))) missing.add(token);
    }
    return [...missing];
  };
}
