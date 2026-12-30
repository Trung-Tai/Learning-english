import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().email("Email không hợp lệ."),
  name: z.string().min(2, "Tên tối thiểu 2 ký tự.").max(80),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự.").max(128),
});

export const loginSchema = z.object({
  email: z.string().email("Email không hợp lệ."),
  password: z.string().min(1, "Vui lòng nhập mật khẩu."),
  scope: z.string().optional(),
});

export const oauthTokenSchema = z.discriminatedUnion("grant_type", [
  z.object({
    grant_type: z.literal("password"),
    username: z.string().email("username phải là email hợp lệ."),
    password: z.string().min(1),
    scope: z.string().optional(),
  }),
  z.object({
    grant_type: z.literal("refresh_token"),
    refresh_token: z.string().min(10),
  }),
]);

export const saveProgressSchema = z.object({
  track: z.enum(["worker_fast_track", "thpt_8plus"]),
  vocabMastered: z.number().int().min(0).optional(),
  masteredVocabIds: z.array(z.string().min(1).max(120)).max(500).optional(),
  grammarScore: z.number().int().min(0).max(100).optional(),
  examScore: z.number().int().min(0).max(100).optional(),
  speakingDone: z.boolean().optional(),
  wrongQuestionIds: z.array(z.string()).optional(),
  completedDay: z.string().regex(/^[A-Za-z0-9-]{1,40}$/).optional(),
  completed: z.boolean().optional(),
});

export const attemptSchema = z.object({
  unitId: z.string().min(1),
  section: z.enum(["vocab", "grammar", "exam", "recall"]),
  questionId: z.string().min(1),
  isCorrect: z.boolean(),
  selectedAnswer: z.string().optional(),
});

export const reviewQuerySchema = z.object({
  track: z.enum(["worker_fast_track", "thpt_8plus"]),
});

export const chatMessageSchema = z.object({
  conversationId: z.string().min(1).max(64).optional(),
  content: z.string().trim().min(1, "Hãy nhập tin nhắn.").max(2000, "Tin nhắn dài tối đa 2000 ký tự."),
  studyContext: z
    .object({
      place: z.string().min(1).max(200),
      screen: z.string().max(8000),
      item: z.string().max(3000).optional(),
    })
    .optional(),
});

export const chatHistorySchema = z.object({
  before: z.coerce.number().int().positive().optional(),
});

export const visitSchema = z.object({
  visitorId: z.string().min(4).max(120),
  path: z.string().min(1).max(255),
});

export const heartbeatSchema = z.object({
  sessionId: z.string().optional(),
  visitorId: z.string().min(4).max(120),
  track: z.string().nullable().optional(),
  unitId: z.string().nullable().optional(),
  incrementSeconds: z.number().int().min(0).max(120).default(15),
});
