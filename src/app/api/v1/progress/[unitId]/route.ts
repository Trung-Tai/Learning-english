import type { NextRequest } from "next/server";
import { progressService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { requireAuth } from "@/core/http/authGuard";
import { saveProgressSchema } from "@/core/validators/schemas";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ unitId: string }> }
) {
  try {
    const claims = await requireAuth(req, "write:progress");
    const { unitId } = await context.params;
    const body = await req.json();
    const parsed = saveProgressSchema.parse(body);
    const updated = await progressService.saveUnitProgress(claims.sub, unitId, parsed);
    return ok({ progress: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
