import { lessonService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";

export async function GET() {
  try {
    const tracks = await lessonService.getTracksOverview();
    return ok({ tracks });
  } catch (error) {
    return handleApiError(error);
  }
}
