import type { NextRequest } from "next/server";
import { lessonService } from "@/core/container";
import { ValidationError } from "@/core/errors/AppError";
import { handleApiError, ok } from "@/core/http/apiResponse";
import type { TrackId } from "@/core/interfaces/types";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ track: string; unitId: string }> }
) {
  try {
    const { track, unitId } = await context.params;
    if (track !== "worker_fast_track" && track !== "thpt_8plus") {
      throw new ValidationError("Track không hợp lệ. Chỉ chấp nhận 'worker_fast_track' hoặc 'thpt_8plus'.");
    }
    const unit = await lessonService.getUnit(track as TrackId, unitId);
    return ok({ track, unit });
  } catch (error) {
    return handleApiError(error);
  }
}
