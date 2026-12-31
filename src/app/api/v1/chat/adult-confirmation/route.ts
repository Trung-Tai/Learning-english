import type { NextRequest } from "next/server";
import { chatService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { requireAuth } from "@/core/http/authGuard";

export async function POST(req: NextRequest) {
  try {
    const claims = await requireAuth(req);
    await chatService.confirmAdult(claims.sub);
    return ok({ adultConfirmed: true });
  } catch (error) {
    return handleApiError(error);
  }
}
