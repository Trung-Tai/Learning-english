import type { NextRequest } from "next/server";
import { isLocalUrl } from "../config/databaseUrl.mjs";

/** Địa chỉ gốc của web, dùng để ghép link quay về sau khi đăng nhập bằng Google/GitHub. */
export function getAppOrigin(req: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  // Địa chỉ localhost trên Vercel là do chép nhầm từ .env, dùng nó sẽ đưa người học về máy của họ.
  if (!configured || (process.env.VERCEL && isLocalUrl(configured))) return req.nextUrl.origin;
  return configured;
}

/**
 * Vercel cho mở cùng một web bằng nhiều địa chỉ phụ, còn Google/GitHub chỉ chấp nhận địa chỉ chính đã khai báo.
 * Trả về trang tương ứng ở địa chỉ chính, hoặc null khi đang ở đúng chỗ.
 */
export function getMainSiteUrl(req: NextRequest): URL | null {
  const mainHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (process.env.VERCEL_ENV !== "production" || !mainHost || req.nextUrl.host === mainHost) return null;
  return new URL(req.nextUrl.pathname, `https://${mainHost}`);
}
