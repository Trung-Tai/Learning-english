import { prisma } from "@/core/db/prisma";
import { handleApiError, ok } from "@/core/http/apiResponse";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return ok({ status: "healthy", database: "connected", timestamp: new Date().toISOString() });
  } catch (error) {
    return handleApiError(error);
  }
}
