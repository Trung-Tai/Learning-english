import type { NextResponse } from "next/server";
import type { AuthTokenResponse } from "../interfaces/types";
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from "./authGuard";

export function setAuthCookies(res: NextResponse, tokens: AuthTokenResponse): void {
  const isProd = process.env.NODE_ENV === "production";
  res.cookies.set(ACCESS_COOKIE_NAME, tokens.access_token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: tokens.expires_in,
  });
  res.cookies.set(REFRESH_COOKIE_NAME, tokens.refresh_token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 7 * 86400,
  });
}

export function clearAuthCookies(res: NextResponse): void {
  res.cookies.set(ACCESS_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  res.cookies.set(REFRESH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
