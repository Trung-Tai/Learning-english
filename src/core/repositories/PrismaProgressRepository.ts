import type { PrismaClient } from "@prisma/client";
import type { IProgressRepository } from "../interfaces/repositories";
import type { CompletedDay, ProgressDto } from "../interfaces/types";

const toCompletedDays = (value: unknown): CompletedDay[] => (Array.isArray(value) ? (value as CompletedDay[]) : []);

export class PrismaProgressRepository implements IProgressRepository {
  constructor(private readonly db: PrismaClient) {}

  private toDto(row: {
    unitId: string;
    track: string;
    vocabMastered: number;
    masteredVocabIds: unknown;
    grammarScore: number;
    examScore: number;
    speakingDone: boolean;
    wrongQuestionIds: unknown;
    completedDays: unknown;
    completedAt: Date | null;
    updatedAt: Date;
  }): ProgressDto {
    return {
      unitId: row.unitId,
      track: row.track,
      vocabMastered: row.vocabMastered,
      masteredVocabIds: Array.isArray(row.masteredVocabIds) ? row.masteredVocabIds.map(String) : [],
      grammarScore: row.grammarScore,
      examScore: row.examScore,
      speakingDone: row.speakingDone,
      wrongQuestionIds: Array.isArray(row.wrongQuestionIds)
        ? row.wrongQuestionIds.map(String)
        : [],
      completedDays: toCompletedDays(row.completedDays),
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async listByUser(userId: string, track?: string): Promise<ProgressDto[]> {
    const rows = await this.db.lessonProgress.findMany({
      where: { userId, ...(track ? { track } : {}) },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map((row) => this.toDto(row));
  }

  async upsertUnitProgress(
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
  ): Promise<ProgressDto> {
    // Có danh sách từ thì số lượng luôn tính từ danh sách, để hai giá trị không lệch nhau.
    const masteredVocabIds = data.masteredVocabIds ? [...new Set(data.masteredVocabIds)] : undefined;
    const vocabMastered = masteredVocabIds?.length ?? data.vocabMastered;

    const existing = await this.db.lessonProgress.findUnique({
      where: { userId_unitId: { userId, unitId } },
    });

    // Học lại một ngày đã xong thì giữ thời điểm hoàn thành lần đầu.
    const savedDays = toCompletedDays(existing?.completedDays);
    const completedDays =
      data.completedDay && !savedDays.some((d) => d.key === data.completedDay)
        ? [...savedDays, { key: data.completedDay, at: new Date().toISOString() }]
        : undefined;
    const daysPatch = completedDays ? { completedDays: completedDays.map((d) => ({ ...d })) } : {};

    const row = await this.db.lessonProgress.upsert({
      where: { userId_unitId: { userId, unitId } },
      update: {
        track: data.track,
        ...(vocabMastered !== undefined ? { vocabMastered } : {}),
        ...(masteredVocabIds !== undefined ? { masteredVocabIds } : {}),
        ...(data.grammarScore !== undefined ? { grammarScore: data.grammarScore } : {}),
        ...(data.examScore !== undefined ? { examScore: data.examScore } : {}),
        ...(data.speakingDone !== undefined ? { speakingDone: data.speakingDone } : {}),
        ...(data.wrongQuestionIds !== undefined ? { wrongQuestionIds: data.wrongQuestionIds } : {}),
        ...daysPatch,
        ...(data.completed === true ? { completedAt: existing?.completedAt ?? new Date() } : {}),
      },
      create: {
        userId,
        unitId,
        track: data.track,
        vocabMastered: vocabMastered ?? 0,
        masteredVocabIds: masteredVocabIds ?? [],
        grammarScore: data.grammarScore ?? 0,
        examScore: data.examScore ?? 0,
        speakingDone: data.speakingDone ?? false,
        wrongQuestionIds: data.wrongQuestionIds ?? [],
        ...daysPatch,
        completedAt: data.completed ? new Date() : null,
      },
    });

    return this.toDto(row);
  }

  async listLatestAttempts(
    userId: string,
    section: string
  ): Promise<Array<{ questionId: string; isCorrect: boolean; createdAt: Date }>> {
    return this.db.exerciseAttempt.findMany({
      where: { userId, section },
      orderBy: { createdAt: "desc" },
      distinct: ["questionId"],
      select: { questionId: true, isCorrect: true, createdAt: true },
    });
  }

  async recordAttempt(data: {
    userId: string;
    unitId: string;
    section: string;
    questionId: string;
    isCorrect: boolean;
    selectedAnswer?: string;
  }): Promise<void> {
    await this.db.exerciseAttempt.create({
      data: {
        userId: data.userId,
        unitId: data.unitId,
        section: data.section,
        questionId: data.questionId,
        isCorrect: data.isCorrect,
        selectedAnswer: data.selectedAnswer ?? null,
      },
    });
  }
}
