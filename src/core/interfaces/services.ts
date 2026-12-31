import type { ReviewRound, StudyDayPage, StudyPlan } from "./lesson";
import type {
  AnalyticsSummaryDto,
  AuthTokenResponse,
  ChatConversationDto,
  ChatMessageDto,
  ChatRole,
  JwtPayloadData,
  OAuthUserProfile,
  ProgressDto,
  SafeUserDto,
  StudyContextInput,
  TrackId,
  TutorReply,
} from "./types";

export interface IPasswordHasher {
  hash(plainText: string): Promise<string>;
  verify(plainText: string, hash: string): Promise<boolean>;
}

export interface ITokenService {
  signAccessToken(payload: Omit<JwtPayloadData, "tokenType">): Promise<string>;
  verifyAccessToken(token: string): Promise<JwtPayloadData>;
  generateRefreshToken(): { raw: string; hash: string };
  hashRefreshToken(rawToken: string): string;
  getAccessTokenTtlSeconds(): number;
  getRefreshTokenExpiresAt(): Date;
}

export interface IOAuthProvider {
  readonly name: "google" | "github";
  isConfigured(): boolean;
  getAuthorizationUrl(state: string, redirectUri: string): string;
  exchangeCodeForProfile(code: string, redirectUri: string): Promise<OAuthUserProfile>;
}

export interface IAuthService {
  register(input: { email: string; name: string; password: string }): Promise<AuthTokenResponse>;
  login(input: { email: string; password: string; scope?: string }): Promise<AuthTokenResponse>;
  refresh(rawRefreshToken: string): Promise<AuthTokenResponse>;
  logout(rawRefreshToken?: string): Promise<void>;
  isRefreshTokenActive(rawRefreshToken: string): Promise<boolean>;
  getCurrentUser(userId: string): Promise<SafeUserDto>;
  loginWithOAuth(profile: OAuthUserProfile): Promise<AuthTokenResponse>;
}

export interface ILessonService {
  getTracksOverview(): Promise<Array<{ track: TrackId; roadmap: Record<string, unknown> }>>;
  getRoadmap(track: TrackId): Promise<Record<string, unknown>>;
  getUnit(track: TrackId, unitId: string): Promise<Record<string, unknown>>;
  getStudyPlan(track: TrackId): Promise<StudyPlan>;
  /** `dayNumber` tính từ 1, chạy liên tục qua mọi bài của lộ trình. */
  getStudyDay(track: TrackId, dayNumber: number): Promise<StudyDayPage>;
}

export interface IReviewService {
  /** Một lượt ôn các từ đã thuộc, từ hay quên và lâu chưa ôn được chọn trước. */
  getRound(userId: string, track: TrackId): Promise<ReviewRound>;
}

export interface IProgressService {
  getUserProgress(userId: string, track?: string): Promise<ProgressDto[]>;
  saveUnitProgress(
    userId: string,
    unitId: string,
    payload: {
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
  logAttempt(
    userId: string,
    payload: {
      unitId: string;
      section: string;
      questionId: string;
      isCorrect: boolean;
      selectedAnswer?: string;
    }
  ): Promise<void>;
}

export interface TutorTurn {
  role: ChatRole;
  content: string;
}

export interface ITutorAi {
  isConfigured(): boolean;
  /** Trả lời tin cuối trong `turns` và sửa lỗi tiếng Anh của tin đó. */
  reply(input: {
    summary: string | null;
    turns: TutorTurn[];
    studyContext?: StudyContextInput;
  }): Promise<TutorReply>;
  /** Gộp phần tóm tắt cũ với các tin tiếp theo thành một bản tóm tắt mới. */
  summarize(input: { summary: string | null; turns: TutorTurn[] }): Promise<string>;
}

export interface IChatService {
  getOverview(
    userId: string
  ): Promise<{ enabled: boolean; adultConfirmed: boolean; conversations: ChatConversationDto[] }>;
  /** Ghi nhận người dùng tự xác nhận đã đủ 18 tuổi; chưa xác nhận thì không gửi tin được. */
  confirmAdult(userId: string): Promise<void>;
  getMessages(
    userId: string,
    conversationId: string,
    beforeId?: number
  ): Promise<{ messages: ChatMessageDto[]; hasMore: boolean }>;
  sendMessage(
    userId: string,
    input: { conversationId?: string; content: string; studyContext?: StudyContextInput }
  ): Promise<{ conversation: ChatConversationDto; messages: ChatMessageDto[] }>;
  /** Tóm tắt phần cũ nếu đoạn chat đã dài; chạy sau khi đã trả lời người học. */
  compactIfNeeded(userId: string, conversationId: string): Promise<void>;
  deleteConversation(userId: string, conversationId: string): Promise<void>;
}

export interface IAnalyticsService {
  trackVisit(input: {
    userId?: string | null;
    visitorId: string;
    path: string;
    userAgent?: string | null;
    ipAddress?: string | null;
  }): Promise<{ id: string; createdAt: string }>;
  heartbeatStudySession(input: {
    sessionId?: string;
    userId?: string | null;
    visitorId: string;
    track?: string | null;
    unitId?: string | null;
    incrementSeconds: number;
  }): Promise<{ sessionId: string; durationSeconds: number }>;
  getDashboardSummary(days?: number): Promise<AnalyticsSummaryDto>;
}
