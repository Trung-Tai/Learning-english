import type { NextRequest } from "next/server";
import { chatService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { requireAuth } from "@/core/http/authGuard";
import { chatHistorySchema } from "@/core/validators/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const claims = await requireAuth(req);
    const { id } = await context.params;
    const { before } = chatHistorySchema.parse({
      before: req.nextUrl.searchParams.get("before") ?? undefined,
    });
    return ok(await chatService.getMessages(claims.sub, id, before));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const claims = await requireAuth(req);
    const { id } = await context.params;
    await chatService.deleteConversation(claims.sub, id);
    return ok({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
