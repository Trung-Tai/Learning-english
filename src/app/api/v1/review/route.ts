import type { NextRequest } from "next/server";
import { reviewService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { requireAuth } from "@/core/http/authGuard";
import { reviewQuerySchema } from "@/core/validators/schemas";

export async function GET(req: NextRequest) {
  try {
    const claims = await requireAuth(req);
    const { track } = reviewQuerySchema.parse({ track: req.nextUrl.searchParams.get("track") });
    return ok(await reviewService.getRound(claims.sub, track));
  } catch (error) {
    return handleApiError(error);
  }
}
