import type { PrismaClient } from "@prisma/client";
import type { IProgressRepository } from "../interfaces/repositories";
import type { ProgressDto } from "../interfaces/types";

export class PrismaProgressRepository implements IProgressRepository {
  constructor(private readonly db: PrismaClient) {}

  private toDto(row: {
    unitId: string;
    track: string;
    vocabMastered: number;
    grammarScore: number;
    examScore: number;
    speakingDone: boolean;
    wrongQuestionIds: unknown;
    completedAt: Date | null;
    updatedAt: Date;
  }): ProgressDto {
    return {
      unitId: row.unitId,
      track: row.track,
      vocabMastered: row.vocabMastered,
      grammarScore: row.grammarScore,
      examScore: row.examScore,
      speakingDone: row.speakingDone,
      wrongQuestionIds: Array.isArray(row.wrongQuestionIds)
        ? row.wrongQuestionIds.map(String)
        : [],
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
      grammarScore?: number;
      examScore?: number;
      speakingDone?: boolean;
      wrongQuestionIds?: string[];
      completed?: boolean;
    }
  ): Promise<ProgressDto> {
    const existing = await this.db.lessonProgress.findUnique({
      where: { userId_unitId: { userId, unitId } },
    });

    const row = await this.db.lessonProgress.upsert({
      where: { userId_unitId: { userId, unitId } },
      update: {
        track: data.track,
        ...(data.vocabMastered !== undefined ? { vocabMastered: data.vocabMastered } : {}),
        ...(data.grammarScore !== undefined ? { grammarScore: data.grammarScore } : {}),
        ...(data.examScore !== undefined ? { examScore: data.examScore } : {}),
        ...(data.speakingDone !== undefined ? { speakingDone: data.speakingDone } : {}),
        ...(data.wrongQuestionIds !== undefined ? { wrongQuestionIds: data.wrongQuestionIds } : {}),
        ...(data.completed === true ? { completedAt: existing?.completedAt ?? new Date() } : {}),
      },
      create: {
        userId,
        unitId,
        track: data.track,
        vocabMastered: data.vocabMastered ?? 0,
        grammarScore: data.grammarScore ?? 0,
        examScore: data.examScore ?? 0,
        speakingDone: data.speakingDone ?? false,
        wrongQuestionIds: data.wrongQuestionIds ?? [],
        completedAt: data.completed ? new Date() : null,
      },
    });

    return this.toDto(row);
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
