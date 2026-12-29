import { Prisma, type PrismaClient } from "@prisma/client";
import { NotFoundError } from "../errors/AppError";
import type { ConversationMemory, IChatRepository } from "../interfaces/repositories";
import type {
  ChatConversationDto,
  ChatMessageDto,
  ChatRole,
  GrammarCorrection,
  TutorReply,
} from "../interfaces/types";

const toRole = (role: string): ChatRole => (role === "assistant" ? "assistant" : "user");

export class PrismaChatRepository implements IChatRepository {
  constructor(private readonly db: PrismaClient) {}

  private toMessage(row: {
    id: number;
    role: string;
    content: string;
    translationVi: string | null;
    corrections: unknown;
    createdAt: Date;
  }): ChatMessageDto {
    return {
      id: row.id,
      role: toRole(row.role),
      content: row.content,
      translationVi: row.translationVi,
      corrections: Array.isArray(row.corrections) ? (row.corrections as GrammarCorrection[]) : null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private toConversation(row: { id: string; title: string; updatedAt: Date }): ChatConversationDto {
    return { id: row.id, title: row.title, updatedAt: row.updatedAt.toISOString() };
  }

  async listConversations(userId: string): Promise<ChatConversationDto[]> {
    const rows = await this.db.chatConversation.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, updatedAt: true },
    });
    return rows.map((row) => this.toConversation(row));
  }

  async findConversation(userId: string, id: string): Promise<ConversationMemory | null> {
    return this.db.chatConversation.findFirst({
      where: { id, userId },
      select: { id: true, summary: true, summaryUpTo: true },
    });
  }

  async deleteConversation(userId: string, id: string): Promise<boolean> {
    const { count } = await this.db.chatConversation.deleteMany({ where: { id, userId } });
    return count > 0;
  }

  async listMessages(conversationId: string, limit: number, beforeId?: number): Promise<ChatMessageDto[]> {
    const rows = await this.db.chatMessage.findMany({
      where: { conversationId, ...(beforeId ? { id: { lt: beforeId } } : {}) },
      orderBy: { id: "desc" },
      take: limit,
    });
    return rows.reverse().map((row) => this.toMessage(row));
  }

  async listMessagesAfter(conversationId: string, afterId: number) {
    const rows = await this.db.chatMessage.findMany({
      where: { conversationId, id: { gt: afterId } },
      orderBy: { id: "asc" },
      select: { id: true, role: true, content: true },
    });
    return rows.map((row) => ({ ...row, role: toRole(row.role) }));
  }

  async saveExchange(data: {
    userId: string;
    conversationId?: string;
    title: string;
    userText: string;
    answer: TutorReply;
  }): Promise<{ conversation: ChatConversationDto; messages: ChatMessageDto[] }> {
    return this.db.$transaction(async (tx) => {
      let id = data.conversationId;
      if (id) {
        // Đoạn chat có thể vừa bị xóa ở tab khác trong lúc chờ AI trả lời.
        const { count } = await tx.chatConversation.updateMany({
          where: { id, userId: data.userId },
          data: { updatedAt: new Date() },
        });
        if (count === 0) throw new NotFoundError("Đoạn chat này không còn nữa.");
      } else {
        id = (await tx.chatConversation.create({ data: { userId: data.userId, title: data.title } })).id;
      }

      const question = await tx.chatMessage.create({
        data: {
          conversationId: id,
          role: "user",
          content: data.userText,
          corrections: data.answer.corrections
            ? (data.answer.corrections as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
        },
      });
      const answer = await tx.chatMessage.create({
        data: {
          conversationId: id,
          role: "assistant",
          content: data.answer.reply,
          translationVi: data.answer.replyVi || null,
        },
      });
      const conversation = await tx.chatConversation.findUniqueOrThrow({ where: { id } });
      return {
        conversation: this.toConversation(conversation),
        messages: [this.toMessage(question), this.toMessage(answer)],
      };
    });
  }

  async updateSummary(id: string, previousUpTo: number, summary: string, summaryUpTo: number): Promise<void> {
    await this.db.chatConversation.updateMany({
      where: { id, summaryUpTo: previousUpTo },
      data: { summary, summaryUpTo },
    });
  }

  async incrementDailyUsage(userId: string, day: string): Promise<number> {
    const row = await this.db.chatUsage.upsert({
      where: { userId_day: { userId, day } },
      create: { userId, day, count: 1 },
      update: { count: { increment: 1 } },
    });
    return row.count;
  }

  async decrementDailyUsage(userId: string, day: string): Promise<void> {
    await this.db.chatUsage.updateMany({
      where: { userId, day, count: { gt: 0 } },
      data: { count: { decrement: 1 } },
    });
  }
}
