import type { NextRequest } from "next/server";
import { authService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { REFRESH_COOKIE_NAME } from "@/core/http/authGuard";
import { clearAuthCookies } from "@/core/http/cookies";

export async function POST(req: NextRequest) {
  try {
    let rawRefreshToken = req.cookies.get(REFRESH_COOKIE_NAME)?.value;
    if (!rawRefreshToken) {
      const body = (await req.json().catch(() => null)) as { refresh_token?: string } | null;
      rawRefreshToken = body?.refresh_token;
    }

    await authService.logout(rawRefreshToken);
    const res = ok({ loggedOut: true });
    clearAuthCookies(res);
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
