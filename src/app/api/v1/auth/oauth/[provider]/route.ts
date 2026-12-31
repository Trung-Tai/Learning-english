import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { oauthRegistry } from "@/core/container";
import { getAppOrigin, getMainSiteUrl } from "@/core/http/appOrigin";
import { redirectToLoginError } from "@/core/http/oauthError";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  try {
    // Phải chuyển trước khi đặt cookie state, vì cookie chỉ dùng được ở địa chỉ đã đặt.
    const mainSite = getMainSiteUrl(req);
    if (mainSite) return NextResponse.redirect(mainSite);

    const { provider: providerName } = await context.params;
    const provider = oauthRegistry.getProvider(providerName);

    const origin = getAppOrigin(req);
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
