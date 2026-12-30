import { NotFoundError } from "../errors/AppError";
import type { PlanDay, PlanStage, StudyDay, StudyDayPage, StudyPlan, UnitPayload } from "../interfaces/lesson";
import type { ILessonRepository } from "../interfaces/repositories";
import type { ILessonService } from "../interfaces/services";
import type { TrackId } from "../interfaces/types";
import { planUnitDays } from "./studyPlanner";

interface RoadmapGroup {
  stage?: number;
  level?: number;
  name: string;
  cefr?: string;
  units: Array<{ id: string; title: string; level?: string }>;
}

interface PlannedUnit {
  unit: UnitPayload;
  days: StudyDay[];
}

/** "Chặng 1: Phá băng (Tuần 1 - 3)" -> { title: "Phá băng", note: "Tuần 1 - 3" } */
function splitName(name: string): { title: string; note: string | null } {
  const withoutPrefix = name.replace(/^(Chặng|Level)\s+\d+:\s*/i, "");
  const match = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(withoutPrefix);
  return match ? { title: match[1], note: match[2] } : { title: withoutPrefix, note: null };
}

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

  async getStudyPlan(track: TrackId): Promise<StudyPlan> {
    const { groups, planned } = await this.planTrack(track);
    let number = 0;
    const stages: PlanStage[] = groups.map((group, index) => ({
      number: group.stage ?? group.level ?? index + 1,
      ...splitName(group.name),
      units: group.units.map((meta) => ({
        id: meta.id,
        title: meta.title,
        level: meta.level ?? group.cefr ?? "",
        days: planned.get(meta.id)!.days.map(
          (day): PlanDay => ({
            number: (number += 1),
            key: day.key,
            title: day.title,
            summary: day.summary,
            minutes: day.minutes,
            steps: day.steps.map((step) => step.label),
          })
        ),
      })),
    }));
    return { track, totalDays: number, stages };
  }

  async getStudyDay(track: TrackId, dayNumber: number): Promise<StudyDayPage> {
    const { planned } = await this.planTrack(track);
    const all = [...planned.values()].flatMap(({ unit, days }) => days.map((day) => ({ unit, days, day })));
    const found = all[dayNumber - 1];
    if (!found) {
      throw new NotFoundError(`Không có ngày ${dayNumber} trong lộ trình '${track}'.`);
    }
    return {
      track,
      number: dayNumber,
      totalDays: all.length,
      unitId: found.unit.unitId,
      unitTitle: found.unit.title,
      unitVocabIds: (found.unit.vocabulary ?? []).map((card) => card.id),
      unitDayKeys: found.days.map((day) => day.key),
      day: found.day,
    };
  }

  private async planTrack(track: TrackId): Promise<{ groups: RoadmapGroup[]; planned: Map<string, PlannedUnit> }> {
    const roadmap = await this.lessonRepo.getRoadmap(track);
    const groups = (roadmap.stages ?? roadmap.levels ?? []) as RoadmapGroup[];
    const entries = await Promise.all(
      groups
        .flatMap((group) => group.units)
        .map(async ({ id }): Promise<[string, PlannedUnit]> => {
          const unit = (await this.getUnit(track, id)) as unknown as UnitPayload;
          return [id, { unit, days: planUnitDays(unit) }];
        })
    );
    return { groups, planned: new Map(entries) };
  }
}
