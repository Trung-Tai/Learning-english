import type { NextRequest } from "next/server";
import { authService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { setAuthCookies } from "@/core/http/cookies";
import { loginSchema } from "@/core/validators/schemas";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.parse(body);
    const tokens = await authService.login(parsed);
    const res = ok(tokens, 200);
    setAuthCookies(res, tokens);
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
