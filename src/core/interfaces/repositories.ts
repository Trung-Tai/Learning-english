import type {
  AuthProviderType,
  AnalyticsSummaryDto,
  OAuthUserProfile,
  ProgressDto,
  TrackId,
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
