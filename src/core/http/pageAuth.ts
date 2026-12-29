import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { authService, tokenService } from "../container";
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from "./authGuard";

/**
 * Trang được xem khi access token còn hạn, hoặc refresh token còn hiệu lực trong database.
 * Ở đây chỉ kiểm tra chứ không gia hạn: Server Component không đặt được cookie, việc gia hạn do
 * trình duyệt làm (xem src/lib/apiFetch.ts).
 */
export async function hasActiveSession(): Promise<boolean> {
  const jar = await cookies();

  const accessToken = jar.get(ACCESS_COOKIE_NAME)?.value;
  if (accessToken) {
    try {
      await tokenService.verifyAccessToken(accessToken);
      return true;
    } catch {
      // Hết hạn hoặc không hợp lệ: xét tiếp refresh token.
    }
  }

  const refreshToken = jar.get(REFRESH_COOKIE_NAME)?.value;
  return refreshToken ? authService.isRefreshTokenActive(refreshToken) : false;
}

/** Chuyển sang trang đăng nhập nếu chưa có phiên; đăng nhập xong sẽ quay lại `path`. */
export async function requirePageSession(path: string): Promise<void> {
  if (await hasActiveSession()) return;
  redirect(path === "/" ? "/login" : `/login?next=${encodeURIComponent(path)}`);
}
