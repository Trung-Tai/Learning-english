import type { NextRequest } from "next/server";
import { analyticsService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { optionalAuth } from "@/core/http/authGuard";
import { heartbeatSchema } from "@/core/validators/schemas";

export async function POST(req: NextRequest) {
  try {
    const claims = await optionalAuth(req);
    const body = await req.json();
    const parsed = heartbeatSchema.parse(body);

    const result = await analyticsService.heartbeatStudySession({
      sessionId: parsed.sessionId,
      userId: claims?.sub ?? null,
      visitorId: parsed.visitorId,
      track: parsed.track ?? null,
      unitId: parsed.unitId ?? null,
      incrementSeconds: parsed.incrementSeconds,
    });
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
