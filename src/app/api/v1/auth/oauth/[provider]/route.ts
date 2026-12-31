import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { oauthRegistry } from "@/core/container";
import { redirectToLoginError } from "@/core/http/oauthError";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider: providerName } = await context.params;
    const provider = oauthRegistry.getProvider(providerName);

    const origin = process.env.NEXT_PUBLIC_APP_URL ?? req.nextUrl.origin;
    const redirectUri = `${origin}/api/v1/auth/oauth/${provider.name}/callback`;
    const state = crypto.randomBytes(24).toString("hex");
    const authUrl = provider.getAuthorizationUrl(state, redirectUri);

    const res = NextResponse.redirect(authUrl);
    res.cookies.set("engpath_oauth_state", state, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return res;
  } catch (error) {
    return redirectToLoginError(req, error);
  }
}
