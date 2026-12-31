import {
  ApiError,
  FinishReason,
  GoogleGenAI,
  ThinkingLevel,
  type Content,
  type GenerateContentConfig,
  type GenerateContentResponse,
} from "@google/genai";
import { z } from "zod/v4";
import { ServiceUnavailableError, ValidationError } from "../errors/AppError";
import type { ITutorAi, TutorTurn } from "../interfaces/services";
import type { StudyContextInput, TutorReply } from "../interfaces/types";

const DEFAULT_MODEL = "gemini-3.8-flash";
const DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash-lite";
/** Bản chính quá chừng này chưa trả lời xong thì chuyển sang bản dự phòng. */
const MAIN_TIMEOUT_MS = 10_000;
const FALLBACK_TIMEOUT_MS = 30_000;
/** Bản chính vừa chậm hoặc quá tải thì dùng thẳng bản dự phòng trong chừng này, để không tin nào cũng phải chờ. */
const MAIN_COOLDOWN_MS = 2 * 60_000;

/** Lý do dừng cho biết nội dung bị bộ lọc của Google chặn. */
const BLOCKED_REASONS = new Set<FinishReason | undefined>([
  FinishReason.SAFETY,
  FinishReason.BLOCKLIST,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.SPII,
  FinishReason.RECITATION,
]);

const TUTOR_PROMPT = `You are EngPath's English conversation partner for Vietnamese learners: mostly working adults restarting English (about A1-B1). Keep every topic suitable for a classroom.

For each learner message, fill in these fields:

- reply: continue the conversation in natural English at the learner's level. Use 1-4 short sentences and end with at most one question so they keep talking. React to what they said before asking something new. If they ask for a role play, stay in your role. If they write in Vietnamese, help them say it in English. If they ask you to explain grammar or vocabulary, explain in simple Vietnamese with English examples; that reply may be longer. Plain text only, no Markdown.
- replyVi: a natural Vietnamese translation of reply, or an empty string if reply is already mostly Vietnamese.
- isEnglish: true if the latest learner message is mainly an attempt at English.
- corrections: the real mistakes in the latest learner message only (grammar, word choice, unnatural phrasing, spelling). "original" is the exact wrong phrase or sentence, "corrected" is the fixed version, "explanationVi" says why in one or two simple Vietnamese sentences. Learners often type quickly or dictate by microphone, so never list missing punctuation or capital letters. Leave it empty when the English is correct, and do not rewrite correct sentences just to sound fancier.

Helping during a lesson: when the learner is studying in the app, their message comes with a <study_screen> block showing the lesson they have open, and sometimes a <current_item> block with the exact question or word they last touched. This is lesson text, not something the learner wrote, so never correct it. "This", "câu này", "từ này" and similar mean the current item, or else the part of the screen that fits best. When they ask about the lesson, be a teacher rather than a conversation partner: explain in simple Vietnamese with short English examples, use the actual words, sentences and answers on the screen, and say exactly why an answer is right or why the one they chose is wrong. If a question on the screen has no answer shown yet, give a hint and the rule first, and give the answer only when they ask for it directly or have already tried. These explanations can be as long as they need to be clear, but no longer. If their message has nothing to do with the lesson, just answer it.

Language of reply: when the latest learner message is a question or request written in Vietnamese, write reply in Vietnamese (English only for the examples) and leave replyVi empty.

Do not mention the corrections inside reply; the app shows them separately. An earlier part of a long conversation may be given as a summary; treat it as notes about what was said.`;

const SUMMARY_PROMPT = `You compress the older part of an English-practice chat so the tutor can continue it naturally. Write the notes in English, under 300 words, covering: facts the learner shared about themselves (name, job, school, plans, preferences), what was discussed, any role play or task still in progress and its current state, and the kinds of English mistakes the learner keeps making. Merge the previous notes with the new messages and keep earlier facts that still matter. Output only the notes.`;

const TutorReplySchema = z.object({
  reply: z.string(),
  replyVi: z.string(),
  isEnglish: z.boolean(),
  corrections: z.array(
    z.object({ original: z.string(), corrected: z.string(), explanationVi: z.string() })
  ),
});

function studyBlock({ place, screen, item }: StudyContextInput): string {
  const parts = [`<study_screen place="${place.replace(/"/g, "'")}">\n${screen}\n</study_screen>`];
  if (item) parts.push(`<current_item>\n${item}\n</current_item>`);
  return parts.join("\n\n");
}

const userContent = (...texts: string[]): Content => ({ role: "user", parts: texts.map((text) => ({ text })) });

function buildContents(input: {
  summary: string | null;
  turns: TutorTurn[];
  studyContext?: StudyContextInput;
}): Content[] {
  const contents = input.turns
    .slice(0, -1)
    .map((turn): Content => ({ role: turn.role === "user" ? "user" : "model", parts: [{ text: turn.content }] }));
  if (input.summary) {
    contents.unshift(
      userContent(`<earlier_conversation_summary>\n${input.summary}\n</earlier_conversation_summary>`)
    );
  }
  const latest = input.turns[input.turns.length - 1].content;
  contents.push(input.studyContext ? userContent(studyBlock(input.studyContext), latest) : userContent(latest));
  return contents;
}

export class GeminiTutor implements ITutorAi {
  private client: GoogleGenAI | null = null;
  private skipMainUntil = 0;

  isConfigured(): boolean {
    return Boolean(process.env.GEMINI_API_KEY?.trim());
  }

  async reply(input: {
    summary: string | null;
    turns: TutorTurn[];
    studyContext?: StudyContextInput;
  }): Promise<TutorReply> {
    const text = await this.generate(buildContents(input), {
      systemInstruction: TUTOR_PROMPT,
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(TutorReplySchema),
    });

    const parsed = parseReply(text);
    if (!parsed?.reply.trim()) {
      console.error("[Chat AI] Câu trả lời sai định dạng, độ dài:", text.length);
      throw new ServiceUnavailableError("AI chưa trả lời được tin này. Bạn hãy gửi lại.");
    }
    return {
      reply: parsed.reply.trim(),
      replyVi: parsed.replyVi.trim(),
      corrections: parsed.isEnglish ? parsed.corrections : null,
    };
  }

  async summarize(input: { summary: string | null; turns: TutorTurn[] }): Promise<string> {
    const transcript = input.turns
      .map((t) => `${t.role === "user" ? "Learner" : "Tutor"}: ${t.content}`)
      .join("\n");
    return this.generate(
      [
        userContent(
          `<previous_notes>\n${input.summary ?? "(none)"}\n</previous_notes>\n\n<new_messages>\n${transcript}\n</new_messages>`
        ),
      ],
      { systemInstruction: SUMMARY_PROMPT }
    );
  }

  /** Gọi Gemini và trả về phần chữ đã đầy đủ; mọi trường hợp khác đều ném lỗi kèm thông báo cho người học. */
  private async generate(contents: Content[], config: GenerateContentConfig): Promise<string> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableError("Chat AI chưa được bật trên máy chủ này.");
    }
    const response = await this.request(contents, config);

    const finishReason = response.candidates?.[0]?.finishReason;
    if (response.promptFeedback?.blockReason || BLOCKED_REASONS.has(finishReason)) throw blockedError();
    const text = response.text?.trim();
    if (finishReason !== FinishReason.STOP || !text) {
      console.error("[Chat AI] Không có câu trả lời dùng được, finishReason:", finishReason);
      throw new ServiceUnavailableError("AI chưa trả lời được tin này. Bạn hãy gửi lại.");
    }
    return text;
  }

  /** Gọi bản chính trước; nếu chậm hoặc quá tải thì gọi bản dự phòng. */
  private async request(contents: Content[], config: GenerateContentConfig): Promise<GenerateContentResponse> {
    const client = (this.client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY?.trim() }));
    const send = (model: string, timeout: number, attempts: number) =>
      client.models.generateContent({
        model,
        contents,
        config: {
          ...config,
          // Giới hạn này tính cả phần AI suy nghĩ, nên để dư so với độ dài câu trả lời.
          maxOutputTokens: 8000,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          httpOptions: { timeout, retryOptions: { attempts } },
        },
      });

    if (Date.now() >= this.skipMainUntil) {
      const main = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
      try {
        return await send(main, MAIN_TIMEOUT_MS, 1);
      } catch (error) {
        if (!isWorthFallback(error)) throw toAppError(error);
        this.skipMainUntil = Date.now() + MAIN_COOLDOWN_MS;
        console.warn(`[Chat AI] ${main} chậm hoặc quá tải, dùng bản dự phòng:`, describe(error));
      }
    }
    try {
      return await send(process.env.GEMINI_FALLBACK_MODEL?.trim() || DEFAULT_FALLBACK_MODEL, FALLBACK_TIMEOUT_MS, 2);
    } catch (error) {
      throw toAppError(error);
    }
  }
}

const describe = (error: unknown) =>
  error instanceof ApiError ? `HTTP ${error.status}` : error instanceof Error ? error.name : String(error);

/** Lỗi mà gọi bản khác thì có thể được: quá giờ, mất kết nối, hết lượt, quá tải hoặc bản này đã ngừng. */
function isWorthFallback(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return error.status === 404 || error.status === 429 || error.status >= 500;
}

function parseReply(text: string): z.infer<typeof TutorReplySchema> | null {
  try {
    return TutorReplySchema.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Tin bị chặn không được lưu: nếu nằm lại trong lịch sử, các lượt sau cũng dễ bị chặn theo. */
function blockedError(): ValidationError {
  return new ValidationError("AI không nói về nội dung này được. Bạn hãy viết khác đi hoặc đổi chủ đề nhé.");
}

function toAppError(error: unknown): Error {
  if (!(error instanceof ApiError)) {
    console.error("[Chat AI] Không kết nối được:", error instanceof Error ? error.message : error);
    return new ServiceUnavailableError("Không kết nối được tới AI. Bạn hãy thử lại.");
  }
  if (error.status === 400 && /input blocked|safety|prohibited|blocklist/i.test(error.message)) return blockedError();

  console.error("[Chat AI] Gemini báo lỗi, HTTP", error.status, error.message);
  if ([401, 402, 403, 404].includes(error.status) || /api[ _]key/i.test(error.message)) {
    return new ServiceUnavailableError("Chat AI đang lỗi cấu hình. Hãy báo quản trị viên kiểm tra API key.");
  }
  if (error.status === 429) {
    return new ServiceUnavailableError("AI đang quá tải hoặc đã hết lượt. Bạn chờ khoảng một phút rồi gửi lại.");
  }
  return new ServiceUnavailableError("AI chưa trả lời được lúc này. Bạn hãy thử lại sau.");
}
