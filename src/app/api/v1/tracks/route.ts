import type { NextRequest } from "next/server";
import { lessonService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { requireAuth } from "@/core/http/authGuard";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, "read:lessons");
    const tracks = await lessonService.getTracksOverview();
    return ok({ tracks });
  } catch (error) {
    return handleApiError(error);
  }
}
