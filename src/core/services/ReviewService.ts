import type { ReviewRound, ReviewWord, UnitPayload } from "../interfaces/lesson";
import type { ILessonRepository, IProgressRepository } from "../interfaces/repositories";
import type { IReviewService } from "../interfaces/services";
import type { TrackId } from "../interfaces/types";

const ROUND_SIZE = 10;

export class ReviewService implements IReviewService {
  constructor(
    private readonly lessonRepo: ILessonRepository,
    private readonly progressRepo: IProgressRepository
  ) {}

  async getRound(userId: string, track: TrackId): Promise<ReviewRound> {
    const [progress, attempts] = await Promise.all([
      this.progressRepo.listByUser(userId, track),
      this.progressRepo.listLatestAttempts(userId, "recall"),
    ]);

    const perUnit = await Promise.all(
      progress
        .filter((p) => p.masteredVocabIds.length > 0)
        .map(async ({ unitId, masteredVocabIds }): Promise<ReviewWord[]> => {
          const unit = (await this.lessonRepo.getUnitContent(track, unitId)) as unknown as UnitPayload | null;
          const mastered = new Set(masteredVocabIds);
          return (unit?.vocabulary ?? []).filter((card) => mastered.has(card.id)).map((card) => ({ unitId, card }));
        })
    );
    const words = perUnit.flat();

    // Từ lần trước gõ sai lên đầu, rồi tới từ chưa ôn lần nào, sau đó là từ lâu chưa ôn nhất.
    const latest = new Map(attempts.map((a) => [a.questionId, a]));
    const priority = ({ card }: ReviewWord): number => {
      const last = latest.get(card.id);
      if (!last) return 1;
      return last.isCorrect ? last.createdAt.getTime() : 0;
    };
    words.sort((a, b) => priority(a) - priority(b));
    return { total: words.length, words: words.slice(0, ROUND_SIZE) };
  }
}
