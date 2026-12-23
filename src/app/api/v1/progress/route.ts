import type { NextRequest } from "next/server";
import { progressService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { requireAuth } from "@/core/http/authGuard";
import { attemptSchema } from "@/core/validators/schemas";

export async function GET(req: NextRequest) {
  try {
    const claims = await requireAuth(req, "read:lessons");
    const track = req.nextUrl.searchParams.get("track") ?? undefined;
    const progress = await progressService.getUserProgress(claims.sub, track);
    return ok({ progress });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const claims = await requireAuth(req, "write:progress");
    const body = await req.json();
    const parsed = attemptSchema.parse(body);
    await progressService.logAttempt(claims.sub, parsed);
    return ok({ recorded: true }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
