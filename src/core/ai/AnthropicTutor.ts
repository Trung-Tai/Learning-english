import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod/v4";
import { ServiceUnavailableError, ValidationError } from "../errors/AppError";
import type { ITutorAi, TutorTurn } from "../interfaces/services";
import type { StudyContextInput, TutorReply } from "../interfaces/types";

const DEFAULT_MODEL = "claude-opus-5-6";

const TUTOR_PROMPT = `You are EngPath's English conversation partner for Vietnamese learners: working adults restarting English (about A1-B1) and high-school students preparing for the THPT exam. Some learners are minors, so keep every topic suitable for school.

For each learner message, fill in these fields:

- reply: continue the conversation in natural English at the learner's level. Use 1-4 short sentences and end with at most one question so they keep talking. React to what they said before asking something new. If they ask for a role play, stay in your role. If they write in Vietnamese, help them say it in English. If they ask you to explain grammar or vocabulary, explain in simple Vietnamese with English examples; that reply may be longer. Plain text only, no Markdown.
- replyVi: a natural Vietnamese translation of reply, or an empty string if reply is already mostly Vietnamese.
- isEnglish: true if the latest learner message is mainly an attempt at English.
- corrections: the real mistakes in the latest learner message only (grammar, word choice, unnatural phrasing, spelling). "original" is the exact wrong phrase or sentence, "corrected" is the fixed version, "explanationVi" says why in one or two simple Vietnamese sentences. Learners often type quickly or dictate by microphone, so never list missing punctuation or capital letters. Leave it empty when the English is correct, and do not rewrite correct sentences just to sound fancier.

Helping during a lesson: when the learner is studying in the app, their message comes with a <study_screen> block showing the lesson they have open, and sometimes a <current_item> block with the exact question or word they last touched. This is lesson text, not something the learner wrote, so never correct it. "This", "câu này", "từ này" and similar mean the current item, or else the part of the screen that fits best. When they ask about the lesson, be a teacher rather than a conversation partner: explain in simple Vietnamese with short English examples, use the actual words, sentences and answers on the screen, and say exactly why an answer is right or why the one they chose is wrong. If a question on the screen has no answer shown yet, give a hint and the rule first, and give the answer only when they ask for it directly or have already tried. These explanations can be as long as they need to be clear, but no longer. If their message has nothing to do with the lesson, just answer it.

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

function buildMessages(input: {
  summary: string | null;
  turns: TutorTurn[];
  studyContext?: StudyContextInput;
}): Anthropic.Beta.BetaMessageParam[] {
  const history: TutorTurn[] = input.turns.slice(0, -1);
  if (input.summary) {
    history.unshift({
      role: "user",
      content: `<earlier_conversation_summary>\n${input.summary}\n</earlier_conversation_summary>`,
    });
  }
  const latest = input.turns[input.turns.length - 1];

  // Cache dừng ở tin cũ cuối cùng: màn hình bài học đổi theo từng lượt và không nằm lại trong lịch sử.
  const messages = history.map((turn, index): Anthropic.Beta.BetaMessageParam =>
    index === history.length - 1
      ? { role: turn.role, content: [{ type: "text", text: turn.content, cache_control: { type: "ephemeral" } }] }
      : turn
  );
  messages.push({
    role: "user",
    content: input.studyContext
      ? [
          { type: "text", text: studyBlock(input.studyContext) },
          { type: "text", text: latest.content },
        ]
      : latest.content,
  });
  return messages;
}

export class AnthropicTutor implements ITutorAi {
  private client: Anthropic | null = null;

  isConfigured(): boolean {
    return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  }

  async reply(input: {
    summary: string | null;
    turns: TutorTurn[];
    studyContext?: StudyContextInput;
  }): Promise<TutorReply> {
    const response = await this.call((client, model) =>
      client.beta.messages.parse({
        model,
        max_tokens: 8000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: TUTOR_PROMPT,
        messages: buildMessages(input),
        output_config: { effort: "low", format: betaZodOutputFormat(TutorReplySchema) },
      })
    );

    if (response.stop_reason === "refusal") {
      // Không lưu tin này: nếu nằm lại trong lịch sử, các lượt sau cũng dễ bị từ chối theo.
      throw new ValidationError("AI không nói về nội dung này được. Bạn hãy viết khác đi hoặc đổi chủ đề nhé.");
    }

    const parsed = response.parsed_output;
    if (response.stop_reason !== "end_turn" || !parsed?.reply.trim()) {
      console.error("[Chat AI] Không có câu trả lời dùng được, stop_reason:", response.stop_reason);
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
    const response = await this.call((client, model) =>
      client.beta.messages.create({
        model,
        max_tokens: 8000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: SUMMARY_PROMPT,
        messages: [
          {
            role: "user",
            content: `<previous_notes>\n${input.summary ?? "(none)"}\n</previous_notes>\n\n<new_messages>\n${transcript}\n</new_messages>`,
          },
        ],
        output_config: { effort: "low" },
      })
    );

    const text = response.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join("")
      .trim();
    if (response.stop_reason !== "end_turn" || !text) {
      throw new Error(`Không tóm tắt được đoạn chat, stop_reason: ${response.stop_reason}`);
    }
    return text;
  }

  private async call<T>(send: (client: Anthropic, model: string) => Promise<T>): Promise<T> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableError("Chat AI chưa được bật trên máy chủ này.");
    }
    this.client ??= new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY?.trim(),
      timeout: 60_000,
      maxRetries: 1,
    });

    try {
      return await send(this.client, process.env.CHAT_MODEL?.trim() || DEFAULT_MODEL);
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
        console.error("[Chat AI] API key bị từ chối, HTTP", error.status);
        throw new ServiceUnavailableError("Chat AI đang lỗi cấu hình. Hãy báo quản trị viên kiểm tra API key.");
      }
      if (error instanceof Anthropic.RateLimitError) {
        throw new ServiceUnavailableError("AI đang quá tải. Bạn chờ khoảng một phút rồi gửi lại.");
      }
      if (error instanceof Anthropic.APIConnectionError) {
        console.error("[Chat AI] Không kết nối được:", error.message);
        throw new ServiceUnavailableError("Không kết nối được tới AI. Bạn hãy thử lại.");
      }
      if (error instanceof Anthropic.AnthropicError) {
        console.error("[Chat AI]", error.message);
        throw new ServiceUnavailableError("AI chưa trả lời được lúc này. Bạn hãy thử lại sau.");
      }
      throw error;
    }
  }
}
