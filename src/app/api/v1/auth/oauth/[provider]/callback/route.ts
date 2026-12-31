import { NextResponse, type NextRequest } from "next/server";
import { authService, oauthRegistry } from "@/core/container";
import { ValidationError } from "@/core/errors/AppError";
import { getAppOrigin } from "@/core/http/appOrigin";
import { setAuthCookies } from "@/core/http/cookies";
import { redirectToLoginError } from "@/core/http/oauthError";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider: providerName } = await context.params;
    const provider = oauthRegistry.getProvider(providerName);

    const code = req.nextUrl.searchParams.get("code");
    const state = req.nextUrl.searchParams.get("state");
    const savedState = req.cookies.get("engpath_oauth_state")?.value;

    if (!code || !state || !savedState || state !== savedState) {
      throw new ValidationError("OAuth 2.0 state hoặc authorization code không hợp lệ.");
    }

    const origin = getAppOrigin(req);
    const redirectUri = `${origin}/api/v1/auth/oauth/${provider.name}/callback`;
    const profile = await provider.exchangeCodeForProfile(code, redirectUri);
    const tokens = await authService.loginWithOAuth(profile);

    const res = NextResponse.redirect(new URL("/", origin));
    setAuthCookies(res, tokens);
    res.cookies.set("engpath_oauth_state", "", { maxAge: 0, path: "/" });
    return res;
  } catch (error) {
    return redirectToLoginError(req, error);
  }
}
