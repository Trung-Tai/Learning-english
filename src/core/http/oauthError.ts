import { NextResponse, type NextRequest } from "next/server";
import { getAppOrigin } from "./appOrigin";

/** Người dùng đang mở thẳng địa chỉ này bằng trình duyệt, nên đưa về trang đăng nhập thay vì hiện JSON. */
export function redirectToLoginError(req: NextRequest, error: unknown): NextResponse {
  console.error("[OAuth] Đăng nhập không thành công:", error);
  return NextResponse.redirect(new URL("/login?error=oauth", getAppOrigin(req)));
}
