import type {
  AuthProviderType,
  AnalyticsSummaryDto,
  ChatConversationDto,
  ChatMessageDto,
  ChatRole,
  OAuthUserProfile,
  ProgressDto,
  TrackId,
  TutorReply,
  UserEntity,
} from "./types";

export interface CreateUserInput {
  email: string;
  name: string;
  passwordHash?: string | null;
  avatarUrl?: string | null;
  provider?: AuthProviderType;
  providerId?: string | null;
}

export interface IUserRepository {
  findById(id: string): Promise<UserEntity | null>;
  findByEmail(email: string): Promise<UserEntity | null>;
  create(data: CreateUserInput): Promise<UserEntity>;
  hasConfirmedAdult(id: string): Promise<boolean>;
  confirmAdult(id: string): Promise<void>;
  countAll(): Promise<number>;
}

export interface IRefreshTokenRepository {
  create(data: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  findValidByHash(tokenHash: string): Promise<{ id: string; userId: string; expiresAt: Date } | null>;
  revokeByHash(tokenHash: string): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
}

export interface IOAuthAccountRepository {
  findUserByProviderAccount(provider: string, providerAccountId: string): Promise<UserEntity | null>;
  upsertAccount(userId: string, profile: OAuthUserProfile): Promise<void>;
}

export interface IProgressRepository {
  listByUser(userId: string, track?: string): Promise<ProgressDto[]>;
  upsertUnitProgress(
    userId: string,
    unitId: string,
    data: {
      track: string;
      vocabMastered?: number;
      masteredVocabIds?: string[];
      grammarScore?: number;
      examScore?: number;
      speakingDone?: boolean;
      wrongQuestionIds?: string[];
      completedDay?: string;
      completed?: boolean;
    }
  ): Promise<ProgressDto>;
  recordAttempt(data: {
    userId: string;
    unitId: string;
    section: string;
    questionId: string;
    isCorrect: boolean;
    selectedAnswer?: string;
  }): Promise<void>;
  /** Lần trả lời gần nhất của từng câu trong một phần. */
  listLatestAttempts(
    userId: string,
    section: string
  ): Promise<Array<{ questionId: string; isCorrect: boolean; createdAt: Date }>>;
}

export interface ConversationMemory {
  id: string;
  summary: string | null;
  summaryUpTo: number;
}

export interface IChatRepository {
  listConversations(userId: string): Promise<ChatConversationDto[]>;
  findConversation(userId: string, id: string): Promise<ConversationMemory | null>;
  /** Trả về false nếu đoạn chat không tồn tại hoặc không phải của người dùng này. */
  deleteConversation(userId: string, id: string): Promise<boolean>;
  /** Các tin mới nhất trước `beforeId`, xếp theo thứ tự thời gian. */
  listMessages(conversationId: string, limit: number, beforeId?: number): Promise<ChatMessageDto[]>;
  /** Các tin chưa nằm trong phần tóm tắt. */
  listMessagesAfter(
    conversationId: string,
    afterId: number
  ): Promise<Array<{ id: number; role: ChatRole; content: string }>>;
  /** Lưu tin của người học cùng câu trả lời; tạo đoạn chat mới nếu chưa có `conversationId`. */
  saveExchange(data: {
    userId: string;
    conversationId?: string;
    title: string;
    userText: string;
    answer: TutorReply;
  }): Promise<{ conversation: ChatConversationDto; messages: ChatMessageDto[] }>;
  /** Chỉ ghi khi phần tóm tắt chưa bị một request khác cập nhật trước. */
  updateSummary(id: string, previousUpTo: number, summary: string, summaryUpTo: number): Promise<void>;
  /** Tăng số tin trong ngày rồi trả về tổng mới. */
  incrementDailyUsage(userId: string, day: string): Promise<number>;
  decrementDailyUsage(userId: string, day: string): Promise<void>;
}

export interface IAnalyticsRepository {
  createVisit(data: {
    userId?: string | null;
    visitorId: string;
    path: string;
    userAgent?: string | null;
    ipAddress?: string | null;
  }): Promise<{ id: string; createdAt: Date }>;
  upsertSessionHeartbeat(data: {
    sessionId?: string;
    userId?: string | null;
    visitorId: string;
    track?: string | null;
    unitId?: string | null;
    incrementSeconds: number;
  }): Promise<{ id: string; durationSeconds: number; lastHeartbeatAt: Date }>;
  getSummary(days?: number): Promise<AnalyticsSummaryDto>;
}

export interface ILessonRepository {
  getRoadmap(track: TrackId): Promise<Record<string, unknown>>;
  getUnitContent(track: TrackId, unitId: string): Promise<Record<string, unknown> | null>;
  listAllTracks(): Promise<Array<{ track: TrackId; roadmap: Record<string, unknown> }>>;
}
