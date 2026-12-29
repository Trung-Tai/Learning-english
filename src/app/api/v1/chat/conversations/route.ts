import type { NextRequest } from "next/server";
import { chatService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { requireAuth } from "@/core/http/authGuard";

export async function GET(req: NextRequest) {
  try {
    const claims = await requireAuth(req);
    return ok(await chatService.getOverview(claims.sub));
  } catch (error) {
    return handleApiError(error);
  }
}
