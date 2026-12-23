import type { NextRequest } from "next/server";
import { analyticsService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { optionalAuth } from "@/core/http/authGuard";
import { visitSchema } from "@/core/validators/schemas";

export async function POST(req: NextRequest) {
  try {
    const claims = await optionalAuth(req);
    const body = await req.json();
    const parsed = visitSchema.parse(body);
    const forwardedFor = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;

    const visit = await analyticsService.trackVisit({
      userId: claims?.sub ?? null,
      visitorId: parsed.visitorId,
      path: parsed.path,
      userAgent: req.headers.get("user-agent"),
      ipAddress: forwardedFor,
    });
    return ok(visit, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
