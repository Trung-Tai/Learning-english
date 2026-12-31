import { ForbiddenError, NotFoundError, ServiceUnavailableError, TooManyRequestsError, ValidationError } from "../errors/AppError";
import type { IChatRepository, IUserRepository } from "../interfaces/repositories";
import type { IChatService, ITutorAi } from "../interfaces/services";
import type { ChatConversationDto, ChatMessageDto, StudyContextInput } from "../interfaces/types";

const PAGE_SIZE = 50;
/** Khi số tin chưa tóm tắt chạm mốc này thì tóm tắt phần cũ... */
const COMPACT_AT = 40;
/** ...và giữ nguyên văn chừng này tin gần nhất. */
const KEEP_RECENT = 16;
/** Nếu tóm tắt bị lỗi thì cứ thêm chừng này tin mới thử lại, để không gọi AI liên tục. */
const COMPACT_RETRY_EVERY = 10;
/** Số tin cũ tối đa gửi kèm, phòng khi tóm tắt lỗi kéo dài. Số chẵn để luôn bắt đầu bằng tin người học. */
const MAX_HISTORY = 80;
const DEFAULT_DAILY_LIMIT = 100;

function dailyLimit(): number {
  const value = Number(process.env.CHAT_DAILY_LIMIT);
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_DAILY_LIMIT;
}

/** Ngày theo giờ Việt Nam, dạng YYYY-MM-DD. */
function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

function toTitle(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > 60 ? `${line.slice(0, 57)}...` : line;
}

export class ChatService implements IChatService {
  constructor(
    private readonly chatRepo: IChatRepository,
    private readonly userRepo: IUserRepository,
    private readonly tutor: ITutorAi
  ) {}

  async getOverview(
    userId: string
  ): Promise<{ enabled: boolean; adultConfirmed: boolean; conversations: ChatConversationDto[] }> {
    const [adultConfirmed, conversations] = await Promise.all([
      this.userRepo.hasConfirmedAdult(userId),
      this.chatRepo.listConversations(userId),
    ]);
    return { enabled: this.tutor.isConfigured(), adultConfirmed, conversations };
  }

  async confirmAdult(userId: string): Promise<void> {
    await this.userRepo.confirmAdult(userId);
  }

  async getMessages(
    userId: string,
    conversationId: string,
    beforeId?: number
  ): Promise<{ messages: ChatMessageDto[]; hasMore: boolean }> {
    await this.requireConversation(userId, conversationId);
    const rows = await this.chatRepo.listMessages(conversationId, PAGE_SIZE + 1, beforeId);
    return { messages: rows.slice(-PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
  }

  async sendMessage(
    userId: string,
    input: { conversationId?: string; content: string; studyContext?: StudyContextInput }
  ): Promise<{ conversation: ChatConversationDto; messages: ChatMessageDto[] }> {
    if (!this.tutor.isConfigured()) {
      throw new ServiceUnavailableError("Chat AI chưa được bật trên máy chủ này.");
    }
    // Điều khoản của Gemini API không cho người dưới 18 tuổi dùng.
    if (!(await this.userRepo.hasConfirmedAdult(userId))) {
      throw new ForbiddenError("Chat AI chỉ dành cho người từ 18 tuổi. Bạn hãy tải lại trang và xác nhận tuổi trước.");
    }
    const memory = input.conversationId
      ? await this.requireConversation(userId, input.conversationId)
      : null;

    const day = today();
    const limit = dailyLimit();
    const used = await this.chatRepo.incrementDailyUsage(userId, day);
    try {
      if (used > limit) {
        throw new TooManyRequestsError(`Bạn đã dùng hết ${limit} tin của hôm nay. Mai mình luyện tiếp nhé.`);
      }
      const history = memory ? await this.chatRepo.listMessagesAfter(memory.id, memory.summaryUpTo) : [];
      const answer = await this.tutor.reply({
        summary: memory?.summary ?? null,
        turns: [
          ...history.slice(-MAX_HISTORY).map(({ role, content }) => ({ role, content })),
          { role: "user", content: input.content },
        ],
        studyContext: input.studyContext,
      });
      // Chỉ lưu khi đã có câu trả lời, để gửi lại sau lỗi không tạo tin trùng.
      return await this.chatRepo.saveExchange({
        userId,
        conversationId: memory?.id,
        // Câu hỏi trong bài thường giống nhau ("giải thích phần này"), nên đặt tên theo chỗ đang học.
        title: toTitle(input.studyContext?.place ?? input.content),
        userText: input.content,
        answer,
      });
    } catch (error) {
      // Tin bị AI từ chối vẫn tính lượt, còn lỗi của máy chủ hay của AI thì không.
      if (!(error instanceof ValidationError)) await this.chatRepo.decrementDailyUsage(userId, day);
      throw error;
    }
  }

  async compactIfNeeded(userId: string, conversationId: string): Promise<void> {
    const memory = await this.chatRepo.findConversation(userId, conversationId);
    if (!memory) return;
    const pending = await this.chatRepo.listMessagesAfter(memory.id, memory.summaryUpTo);
    const extra = pending.length - COMPACT_AT;
    if (extra < 0 || extra % COMPACT_RETRY_EVERY !== 0) return;

    const older = pending.slice(0, -KEEP_RECENT);
    const summary = await this.tutor.summarize({
      summary: memory.summary,
      turns: older.map(({ role, content }) => ({ role, content })),
    });
    await this.chatRepo.updateSummary(memory.id, memory.summaryUpTo, summary, older[older.length - 1].id);
  }

  async deleteConversation(userId: string, conversationId: string): Promise<void> {
    if (!(await this.chatRepo.deleteConversation(userId, conversationId))) {
      throw new NotFoundError("Không tìm thấy đoạn chat này.");
    }
  }

  private async requireConversation(userId: string, id: string) {
    const conversation = await this.chatRepo.findConversation(userId, id);
    if (!conversation) throw new NotFoundError("Không tìm thấy đoạn chat này.");
    return conversation;
  }
}
