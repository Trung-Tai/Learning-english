import type { NextRequest } from "next/server";
import { isLocalUrl } from "../config/databaseUrl.mjs";

/** Địa chỉ gốc của web, dùng để ghép link quay về sau khi đăng nhập bằng Google/GitHub. */
export function getAppOrigin(req: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  // Địa chỉ localhost trên Vercel là do chép nhầm từ .env, dùng nó sẽ đưa người học về máy của họ.
  if (!configured || (process.env.VERCEL && isLocalUrl(configured))) return req.nextUrl.origin;
  return configured;
}
