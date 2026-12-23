import { NextResponse, type NextRequest } from "next/server";
import { authService } from "@/core/container";
import { handleApiError } from "@/core/http/apiResponse";
import { oauthTokenSchema } from "@/core/validators/schemas";

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") ?? "";
    let rawBody: Record<string, string>;

    if (contentType.includes("application/x-www-form-urlencoded")) {
      const form = await req.formData();
      rawBody = Object.fromEntries(
        Array.from(form.entries()).map(([k, v]) => [k, String(v)])
      );
    } else {
      rawBody = (await req.json()) as Record<string, string>;
    }

    const parsed = oauthTokenSchema.parse(rawBody);
    const tokens =
      parsed.grant_type === "password"
        ? await authService.login({
            email: parsed.username,
            password: parsed.password,
            scope: parsed.scope,
          })
        : await authService.refresh(parsed.refresh_token);

    // RFC 6749 OAuth 2.0 standard response shape
    return NextResponse.json(
      {
        access_token: tokens.access_token,
        token_type: tokens.token_type,
        expires_in: tokens.expires_in,
        refresh_token: tokens.refresh_token,
        scope: tokens.scope,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          Pragma: "no-cache",
        },
      }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
