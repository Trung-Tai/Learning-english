export type TrackId = "worker_fast_track" | "thpt_8plus";

export type UserRole = "USER" | "ADMIN";
export type AuthProviderType = "LOCAL" | "GOOGLE" | "GITHUB";

export interface UserEntity {
  id: string;
  email: string;
  name: string;
  passwordHash: string | null;
  avatarUrl: string | null;
  role: UserRole;
  provider: AuthProviderType;
  providerId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SafeUserDto {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: UserRole;
  provider: AuthProviderType;
  createdAt: string;
}

export interface JwtPayloadData {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  scopes: string[];
  tokenType: "access";
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token: string;
  scope: string;
  user: SafeUserDto;
}

export interface OAuthUserProfile {
  provider: "google" | "github";
  providerAccountId: string;
  email: string;
  name: string;
  avatarUrl?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: Date;
}

export interface CompletedDay {
  /** Mã ngày trong bài, ví dụ "v1". */
  key: string;
  at: string;
}

export interface ProgressDto {
  unitId: string;
  track: string;
  vocabMastered: number;
  masteredVocabIds: string[];
  grammarScore: number;
  examScore: number;
  speakingDone: boolean;
  wrongQuestionIds: string[];
  completedDays: CompletedDay[];
  completedAt: string | null;
  updatedAt: string;
}

export interface GrammarCorrection {
  original: string;
  corrected: string;
  explanationVi: string;
}

export type ChatRole = "user" | "assistant";

export interface ChatMessageDto {
  id: number;
  role: ChatRole;
  content: string;
  translationVi: string | null;
  /** null: không kiểm tra (tin của AI, hoặc tin không phải tiếng Anh); []: không có lỗi. */
  corrections: GrammarCorrection[] | null;
  createdAt: string;
}

export interface ChatConversationDto {
  id: string;
  title: string;
  updatedAt: string;
}

/** Nội dung bài học đang hiện trên màn hình khi người học hỏi AI; không lưu lại. */
export interface StudyContextInput {
  place: string;
  screen: string;
  /** Câu hỏi hoặc từ người học vừa chạm vào. */
  item?: string;
}

export interface TutorReply {
  reply: string;
  replyVi: string;
  corrections: GrammarCorrection[] | null;
}

export interface DailyTrafficPoint {
  date: string;
  visits: number;
  studyMinutes: number;
}

export interface AnalyticsSummaryDto {
  totalVisits: number;
  uniqueVisitors: number;
  todayVisits: number;
  totalStudySeconds: number;
  activeSessionsCount: number;
  averageSessionSeconds: number;
  registeredUsersCount: number;
  dailySeries: DailyTrafficPoint[];
  topUnits: Array<{
    unitId: string;
    track: string;
    totalSeconds: number;
    sessionsCount: number;
  }>;
  recentSessions: Array<{
    id: string;
    userName: string;
    visitorId: string;
    track: string | null;
    unitId: string | null;
    durationSeconds: number;
    lastHeartbeatAt: string;
    isActive: boolean;
  }>;
}
