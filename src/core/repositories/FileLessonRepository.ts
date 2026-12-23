import fs from "node:fs/promises";
import path from "node:path";
import type { ILessonRepository } from "../interfaces/repositories";
import type { TrackId } from "../interfaces/types";

const DATA_ROOT = path.resolve(process.cwd(), "data");

export class FileLessonRepository implements ILessonRepository {
  private getTrackDir(track: TrackId): string {
    return track === "worker_fast_track" ? "worker" : "thpt";
  }

  private resolveSafePath(relativePath: string): string {
    const normalized = path.resolve(process.cwd(), relativePath);
    if (!normalized.startsWith(DATA_ROOT)) {
      throw new Error("Invalid lesson data path.");
    }
    return normalized;
  }

  async getRoadmap(track: TrackId): Promise<Record<string, unknown>> {
    const folder = this.getTrackDir(track);
    const filePath = this.resolveSafePath(path.join("data", folder, "roadmap.json"));
    const raw = await fs.readFile(filePath, "utf-8");
    return JSON.parse(raw) as Record<string, unknown>;
  }

  async getUnitContent(track: TrackId, unitId: string): Promise<Record<string, unknown> | null> {
    const roadmap = await this.getRoadmap(track);
    let targetFile: string | undefined;

    if (track === "worker_fast_track") {
      const stages = (roadmap.stages as Array<{ units?: Array<Record<string, unknown>> }>) ?? [];
      for (const stage of stages) {
        const found = stage.units?.find((u) => u.id === unitId);
        if (found?.dataFile) {
          targetFile = String(found.dataFile);
          break;
        }
      }
    } else {
      const levels = (roadmap.levels as Array<Record<string, unknown>>) ?? [];
      const found = levels.find(
        (lv) => `thpt-lv${lv.level}` === unitId || `level-${lv.level}` === unitId || String(lv.level) === unitId
      );
      if (found?.dataFile) {
        targetFile = String(found.dataFile);
      } else {
        // Also allow matching unitId inside the files directly
        for (const lv of levels) {
          if (!lv.dataFile) continue;
          const content = await this.readJsonSafe(String(lv.dataFile));
          if (content?.unitId === unitId) {
            return content;
          }
        }
      }
    }

    if (!targetFile) return null;
    return this.readJsonSafe(targetFile);
  }

  private async readJsonSafe(relPath: string): Promise<Record<string, unknown> | null> {
    try {
      const fullPath = this.resolveSafePath(relPath);
      const raw = await fs.readFile(fullPath, "utf-8");
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  async listAllTracks(): Promise<Array<{ track: TrackId; roadmap: Record<string, unknown> }>> {
    const [worker, thpt] = await Promise.all([
      this.getRoadmap("worker_fast_track"),
      this.getRoadmap("thpt_8plus"),
    ]);
    return [
      { track: "worker_fast_track", roadmap: worker },
      { track: "thpt_8plus", roadmap: thpt },
    ];
  }
}
