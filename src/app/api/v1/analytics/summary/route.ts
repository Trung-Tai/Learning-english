import type { NextRequest } from "next/server";
import { analyticsService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";

export async function GET(req: NextRequest) {
  try {
    const daysParam = req.nextUrl.searchParams.get("days");
    const days = daysParam ? Number(daysParam) : 7;
    const summary = await analyticsService.getDashboardSummary(Number.isFinite(days) ? days : 7);
    return ok(summary);
  } catch (error) {
    return handleApiError(error);
  }
}
