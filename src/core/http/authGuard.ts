import type { NextRequest } from "next/server";
import { tokenService } from "../container";
import { ForbiddenError, UnauthorizedError } from "../errors/AppError";
import type { JwtPayloadData } from "../interfaces/types";

export const ACCESS_COOKIE_NAME = "engpath_access_token";
export const REFRESH_COOKIE_NAME = "engpath_refresh_token";

export function extractAccessToken(req: NextRequest): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  return req.cookies.get(ACCESS_COOKIE_NAME)?.value ?? null;
}

export async function requireAuth(
  req: NextRequest,
  requiredScope?: string
): Promise<JwtPayloadData> {
  const token = extractAccessToken(req);
  if (!token) {
    throw new UnauthorizedError("Thiếu Bearer token hoặc phiên đăng nhập.");
  }

  const payload = await tokenService.verifyAccessToken(token);
  if (requiredScope && !payload.scopes.includes(requiredScope) && !payload.scopes.includes("admin:all")) {
    throw new ForbiddenError(`Thiếu quyền '${requiredScope}'.`);
  }
  return payload;
}

export async function requireAdmin(req: NextRequest): Promise<JwtPayloadData> {
  const payload = await requireAuth(req);
  if (payload.role !== "ADMIN") {
    throw new ForbiddenError("Chỉ quản trị viên mới xem được nội dung này.");
  }
  return payload;
}

export async function optionalAuth(req: NextRequest): Promise<JwtPayloadData | null> {
  const token = extractAccessToken(req);
  if (!token) return null;
  try {
    return await tokenService.verifyAccessToken(token);
  } catch {
    return null;
  }
}
