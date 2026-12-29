// Kiểm tra tính nhất quán của dữ liệu bài học trong thư mục data/.
// Chạy: node scripts/validate-lessons.mjs  (hoặc: npm run validate:lessons)

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCoverageChecker } from "./lib/word-coverage.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const seenIds = new Map();
let supportCount = 0;

const norm = (s) => String(s).trim().toLowerCase().replace(/\s+/g, " ");
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf-8"));

function fail(file, where, message) {
  errors.push(`${file} › ${where}: ${message}`);
}

function trackId(file, id) {
  if (!id) return;
  if (seenIds.has(id)) fail(file, id, `id trùng với ${seenIds.get(id)}`);
  else seenIds.set(id, file);
}

// Câu trắc nghiệm: đáp án hợp lệ, whyWrong phủ đúng các lựa chọn sai, không có lựa chọn trùng.
function checkChoice(file, where, q, { requireWhyWrong = true } = {}) {
  const { options, answerIndex } = q;
  if (!Array.isArray(options) || options.length < 2) return fail(file, where, "thiếu options");
  if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= options.length) {
    return fail(file, where, `answerIndex ${answerIndex} nằm ngoài options`);
  }
  if (new Set(options.map(norm)).size !== options.length) fail(file, where, "có lựa chọn trùng nhau");
  if (!q.explanationVi) fail(file, where, "thiếu explanationVi");

  if (q.whyWrong) {
    const expected = options.map((_, i) => String(i)).filter((i) => i !== String(answerIndex));
    const actual = Object.keys(q.whyWrong).sort();
    if (actual.join() !== expected.join()) {
      fail(file, where, `whyWrong có khóa [${actual}] nhưng cần [${expected}]`);
    }
  } else if (requireWhyWrong) {
    fail(file, where, "thiếu whyWrong");
  }

  // Câu hoàn chỉnh phải chứa đáp án đúng (bỏ qua câu chọn vị trí / chọn nguyên câu).
  const answer = options[answerIndex];
  if (q.sentenceCompleted && !norm(q.sentenceCompleted).includes(norm(answer))) {
    fail(file, where, `sentenceCompleted không chứa đáp án "${answer}"`);
  }
}

function checkExercise(file, ex) {
  const where = ex.id ?? "(không có id)";
  trackId(file, ex.id);

  if (ex.type === "matching") {
    const lefts = ex.pairs.map((p) => norm(p.left));
    const rights = ex.pairs.map((p) => norm(p.right));
    if (new Set(lefts).size !== lefts.length) fail(file, where, "cột trái bị trùng");
    if (new Set(rights).size !== rights.length) fail(file, where, "cột phải bị trùng");
    return;
  }

  if (ex.type === "typing_recall") {
    if (!ex.answer) return fail(file, where, "thiếu answer");
    if (ex.hintFirstLetter) {
      const shape = ex.answer.replace(/[^\s]/g, (ch, i) => (i === 0 || ex.answer[i - 1] === " " ? ch : "_"));
      if (shape.toLowerCase() !== ex.hintFirstLetter.toLowerCase()) {
        fail(file, where, `gợi ý "${ex.hintFirstLetter}" không khớp độ dài đáp án "${ex.answer}" (cần "${shape}")`);
      }
    }
    return;
  }

  if (ex.type === "word_order") {
    const sorted = (s) => norm(s).split(" ").sort().join(" ");
    if (sorted(ex.scrambledWords.join(" ")) !== sorted(ex.answerSentence)) {
      fail(file, where, "các mảnh từ không ghép lại được thành answerSentence");
    }
    if (norm(ex.scrambledWords.join(" ")) === norm(ex.answerSentence)) {
      fail(file, where, "các mảnh từ đang ở sẵn đúng thứ tự (chưa xáo trộn)");
    }
    return;
  }

  checkChoice(file, where, ex);
}

function checkUnit(file) {
  const unit = readJson(file);
  if (!unit.unitId || !unit.title) fail(file, "unit", "thiếu unitId hoặc title");

  for (const card of unit.vocabulary ?? []) {
    trackId(file, card.id);
    for (const key of ["word", "ipa", "pos", "level", "meaningVi", "exampleEn", "exampleVi"]) {
      if (!card[key]) fail(file, card.id, `thiếu ${key}`);
    }
    if (card.ipa && !/^\/.+\/$/.test(card.ipa)) fail(file, card.id, `IPA sai định dạng: ${card.ipa}`);
  }

  const supportSeen = new Set();
  for (const w of unit.supportVocabulary ?? []) {
    const where = `từ cần biết "${w.word}"`;
    for (const key of ["word", "ipa", "partOfSpeech", "meaningVi", "exampleEn"]) {
      if (!w[key]) fail(file, where, `thiếu ${key}`);
    }
    if (w.ipa && !/^\/.+\/$/.test(w.ipa)) fail(file, where, `IPA sai định dạng: ${w.ipa}`);
    if (!["vocabulary", "grammar", "speaking", "exam"].includes(w.section)) {
      fail(file, where, `section không hợp lệ: ${w.section}`);
    }
    if (supportSeen.has(norm(w.word))) fail(file, where, "bị trùng trong bài");
    supportSeen.add(norm(w.word));
    supportCount++;
  }

  for (const ex of unit.vocabularyExercises ?? []) checkExercise(file, ex);
  for (const ex of unit.grammar?.exercises ?? []) checkExercise(file, ex);

  for (const dlg of unit.speaking?.dialogues ?? []) {
    trackId(file, dlg.id);
    if (!dlg.turns?.length) fail(file, dlg.id, "hội thoại không có lượt nói");
    if (!dlg.turns?.some((t) => t.speaker === "You")) fail(file, dlg.id, "không có lượt nói của 'You'");
    for (const turn of dlg.turns ?? []) {
      if (!turn.en || !turn.vi) fail(file, dlg.id, "lượt nói thiếu en/vi");
    }
  }

  const exam = unit.examPractice ?? {};
  for (const key of ["noticeCloze", "leafletCloze", "clozeText", "readingShort", "readingLong"]) {
    const section = exam[key];
    if (!section) continue;
    const numbers = section.questions.map((q) => q.number);
    if (new Set(numbers).size !== numbers.length) fail(file, key, "số thứ tự câu hỏi bị trùng");

    for (const q of section.questions) {
      const where = `${key} câu ${q.number}`;
      const isReading = key.startsWith("reading");
      checkChoice(file, where, q, { requireWhyWrong: !isReading });
      if (!isReading && !section.passage.includes(`(${q.number}) ______`)) {
        fail(file, where, "không tìm thấy chỗ trống tương ứng trong đoạn văn");
      }
      // Nút "Soi dẫn chứng" chỉ tô sáng được khi trích dẫn khớp nguyên văn đoạn văn.
      if (q.evidenceQuote && !section.passage.includes(q.evidenceQuote)) {
        fail(file, where, "evidenceQuote không khớp nguyên văn đoạn văn");
      }
    }
  }

  for (const item of exam.arrangement?.items ?? []) {
    trackId(file, item.id);
    checkChoice(file, item.id, item, { requireWhyWrong: false });
    const letters = Object.keys(item.sentences).sort().join("");
    for (const opt of item.options) {
      const used = opt.split("-").map((s) => s.trim()).sort().join("");
      if (used !== letters) fail(file, item.id, `phương án "${opt}" không dùng đủ các câu ${letters}`);
    }
  }

  return unit;
}

function checkSupportCount(meta, unit) {
  const actual = unit.supportVocabulary?.length ?? 0;
  if (actual !== meta.supportCount) {
    fail(meta.dataFile, "unit", `có ${actual} từ cần biết nhưng roadmap ghi ${meta.supportCount}`);
  }
}

// Mọi từ trong câu của bài phải có ở danh sách từ của bài đó hoặc của một bài trước.
function checkWordCoverage(file, unit, findUntaughtWords) {
  const missing = findUntaughtWords(unit);
  if (missing.length > 0) fail(file, "từ chưa dạy", `thêm vào supportVocabulary: ${missing.join(", ")}`);
}

// Lộ trình Đi làm: file tồn tại, id khớp, số từ vựng khớp.
const worker = readJson("data/worker/roadmap.json");
const workerCoverage = createCoverageChecker();
for (const stage of worker.stages) {
  for (const u of stage.units) {
    if (!fs.existsSync(path.join(ROOT, u.dataFile))) {
      fail("data/worker/roadmap.json", u.id, `không tìm thấy ${u.dataFile}`);
      continue;
    }
    const unit = checkUnit(u.dataFile);
    if (unit.unitId !== u.id) fail(u.dataFile, "unit", `unitId "${unit.unitId}" khác roadmap "${u.id}"`);
    checkSupportCount(u, unit);
    checkWordCoverage(u.dataFile, unit, workerCoverage);
    if (unit.stage !== stage.stage) fail(u.dataFile, "unit", `stage ${unit.stage} khác roadmap ${stage.stage}`);
    if ((unit.vocabulary?.length ?? 0) !== u.vocabCount) {
      fail(u.dataFile, "unit", `có ${unit.vocabulary?.length ?? 0} từ vựng nhưng roadmap ghi ${u.vocabCount}`);
    }
  }
}

// Lộ trình THPT: file tồn tại, id và level khớp, số từ vựng khớp.
const thpt = readJson("data/thpt/roadmap.json");
const thptCoverage = createCoverageChecker();
for (const lv of thpt.levels) {
  if (!lv.units?.length) fail("data/thpt/roadmap.json", `level ${lv.level}`, "chưa có bài học nào");
  for (const u of lv.units ?? []) {
    if (!fs.existsSync(path.join(ROOT, u.dataFile))) {
      fail("data/thpt/roadmap.json", u.id, `không tìm thấy ${u.dataFile}`);
      continue;
    }
    const unit = checkUnit(u.dataFile);
    if (unit.unitId !== u.id) fail(u.dataFile, "unit", `unitId "${unit.unitId}" khác roadmap "${u.id}"`);
    checkSupportCount(u, unit);
    checkWordCoverage(u.dataFile, unit, thptCoverage);
    if (unit.level !== lv.level) fail(u.dataFile, "unit", `level ${unit.level} khác roadmap ${lv.level}`);
    if ((unit.vocabulary?.length ?? 0) !== u.vocabCount) {
      fail(u.dataFile, "unit", `có ${unit.vocabulary?.length ?? 0} từ vựng nhưng roadmap ghi ${u.vocabCount}`);
    }
    if (lv.focusExamTypes.includes("full_mock_exam_40q")) checkFullMockExam(u.dataFile, unit);
  }
}

// Đề thi thử đầy đủ: đúng số câu từng dạng theo examFormat và đánh số liên tục 1..N.
function checkFullMockExam(file, unit) {
  const sectionKey = {
    notice_cloze: "noticeCloze",
    leaflet_cloze: "leafletCloze",
    arrangement: "arrangement",
    cloze_text: "clozeText",
    reading_short: "readingShort",
    reading_long: "readingLong",
  };
  const exam = unit.examPractice ?? {};
  const numbers = [];
  for (const section of thpt.examFormat.sections) {
    const data = exam[sectionKey[section.type]];
    const questions = data?.questions ?? data?.items ?? [];
    if (questions.length !== section.count) {
      fail(file, section.type, `có ${questions.length} câu nhưng cấu trúc đề yêu cầu ${section.count}`);
    }
    numbers.push(...questions.map((q) => q.number));
  }
  const expected = Array.from({ length: thpt.examFormat.totalQuestions }, (_, i) => i + 1);
  if (numbers.join() !== expected.join()) {
    fail(file, "đề thi thử", `số câu phải chạy liên tục 1..${expected.length} theo đúng thứ tự các dạng`);
  }
}

if (errors.length > 0) {
  console.error(`Phát hiện ${errors.length} lỗi dữ liệu bài học:\n`);
  for (const e of errors) console.error(` - ${e}`);
  process.exit(1);
}
console.log(
  `OK: ${seenIds.size} mục (từ vựng, bài tập, hội thoại) và ${supportCount} từ cần biết hợp lệ, không có lỗi.`
);
