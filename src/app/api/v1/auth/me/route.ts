import type { NextRequest } from "next/server";
import { authService, oauthRegistry } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { requireAuth } from "@/core/http/authGuard";

export async function GET(req: NextRequest) {
  try {
    const claims = await requireAuth(req);
    const user = await authService.getCurrentUser(claims.sub);
    return ok({
      user,
      scopes: claims.scopes,
      oauthProviders: oauthRegistry.listAvailable(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
