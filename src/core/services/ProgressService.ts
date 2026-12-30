import type { IProgressRepository } from "../interfaces/repositories";
import type { IProgressService } from "../interfaces/services";
import type { ProgressDto } from "../interfaces/types";

export class ProgressService implements IProgressService {
  constructor(private readonly progressRepo: IProgressRepository) {}

  async getUserProgress(userId: string, track?: string): Promise<ProgressDto[]> {
    return this.progressRepo.listByUser(userId, track);
  }

  async saveUnitProgress(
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
  ): Promise<ProgressDto> {
    return this.progressRepo.upsertUnitProgress(userId, unitId, payload);
  }

  async logAttempt(
    userId: string,
    payload: {
      unitId: string;
      section: string;
      questionId: string;
      isCorrect: boolean;
      selectedAnswer?: string;
    }
  ): Promise<void> {
    await this.progressRepo.recordAttempt({
      userId,
      ...payload,
    });
  }
}
