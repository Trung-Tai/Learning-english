import { GeminiTutor } from "./ai/GeminiTutor";
import { BcryptPasswordHasher } from "./auth/BcryptPasswordHasher";
import { JoseTokenService } from "./auth/JoseTokenService";
import {
  GithubOAuthProvider,
  GoogleOAuthProvider,
  OAuthProviderRegistry,
} from "./auth/OAuthProviders";
import { prisma } from "./db/prisma";
import { FileLessonRepository } from "./repositories/FileLessonRepository";
import { PrismaAnalyticsRepository } from "./repositories/PrismaAnalyticsRepository";
import { PrismaChatRepository } from "./repositories/PrismaChatRepository";
import { PrismaOAuthAccountRepository } from "./repositories/PrismaOAuthAccountRepository";
import { PrismaProgressRepository } from "./repositories/PrismaProgressRepository";
import { PrismaRefreshTokenRepository } from "./repositories/PrismaRefreshTokenRepository";
import { PrismaUserRepository } from "./repositories/PrismaUserRepository";
import { AnalyticsService } from "./services/AnalyticsService";
import { AuthService } from "./services/AuthService";
import { ChatService } from "./services/ChatService";
import { LessonService } from "./services/LessonService";
import { ProgressService } from "./services/ProgressService";
import { ReviewService } from "./services/ReviewService";

const userRepo = new PrismaUserRepository(prisma);
const refreshTokenRepo = new PrismaRefreshTokenRepository(prisma);
const oauthAccountRepo = new PrismaOAuthAccountRepository(prisma);
const progressRepo = new PrismaProgressRepository(prisma);
const analyticsRepo = new PrismaAnalyticsRepository(prisma);
const lessonRepo = new FileLessonRepository();

const passwordHasher = new BcryptPasswordHasher(12);
export const tokenService = new JoseTokenService();

export const oauthRegistry = new OAuthProviderRegistry([
  new GoogleOAuthProvider(),
  new GithubOAuthProvider(),
]);

export const authService = new AuthService(
  userRepo,
  refreshTokenRepo,
  oauthAccountRepo,
  passwordHasher,
  tokenService
);

export const lessonService = new LessonService(lessonRepo);
export const progressService = new ProgressService(progressRepo);
export const reviewService = new ReviewService(lessonRepo, progressRepo);
export const chatService = new ChatService(new PrismaChatRepository(prisma), userRepo, new GeminiTutor());
export const analyticsService = new AnalyticsService(analyticsRepo);
