import { NotFoundError } from "../errors/AppError";
import type { ILessonRepository } from "../interfaces/repositories";
import type { ILessonService } from "../interfaces/services";
import type { TrackId } from "../interfaces/types";

export class LessonService implements ILessonService {
  constructor(private readonly lessonRepo: ILessonRepository) {}

  async getTracksOverview(): Promise<Array<{ track: TrackId; roadmap: Record<string, unknown> }>> {
    return this.lessonRepo.listAllTracks();
  }

  async getRoadmap(track: TrackId): Promise<Record<string, unknown>> {
    return this.lessonRepo.getRoadmap(track);
  }

  async getUnit(track: TrackId, unitId: string): Promise<Record<string, unknown>> {
    const unit = await this.lessonRepo.getUnitContent(track, unitId);
    if (!unit) {
      throw new NotFoundError(`Không tìm thấy bài học '${unitId}' trong lộ trình '${track}'.`);
    }
    return unit;
  }
}
