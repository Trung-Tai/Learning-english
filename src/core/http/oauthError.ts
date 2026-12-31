import { NextResponse, type NextRequest } from "next/server";

/** Người dùng đang mở thẳng địa chỉ này bằng trình duyệt, nên đưa về trang đăng nhập thay vì hiện JSON. */
export function redirectToLoginError(req: NextRequest, error: unknown): NextResponse {
  console.error("[OAuth] Đăng nhập không thành công:", error);
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? req.nextUrl.origin;
  return NextResponse.redirect(new URL("/login?error=oauth", origin));
}
