import type { NextRequest } from "next/server";
import { authService } from "@/core/container";
import { UnauthorizedError } from "@/core/errors/AppError";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { REFRESH_COOKIE_NAME } from "@/core/http/authGuard";
import { setAuthCookies } from "@/core/http/cookies";

export async function POST(req: NextRequest) {
  try {
    let rawRefreshToken = req.cookies.get(REFRESH_COOKIE_NAME)?.value;
    if (!rawRefreshToken) {
      const body = (await req.json().catch(() => null)) as { refresh_token?: string } | null;
      rawRefreshToken = body?.refresh_token;
    }
    if (!rawRefreshToken) {
      throw new UnauthorizedError("Thiếu refresh_token.");
    }

    const tokens = await authService.refresh(rawRefreshToken);
    const res = ok(tokens);
    setAuthCookies(res, tokens);
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
