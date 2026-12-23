import type { IAnalyticsRepository } from "../interfaces/repositories";
import type { IAnalyticsService } from "../interfaces/services";
import type { AnalyticsSummaryDto } from "../interfaces/types";

export class AnalyticsService implements IAnalyticsService {
  constructor(private readonly analyticsRepo: IAnalyticsRepository) {}

  async trackVisit(input: {
    userId?: string | null;
    visitorId: string;
    path: string;
    userAgent?: string | null;
    ipAddress?: string | null;
  }): Promise<{ id: string; createdAt: string }> {
    const visit = await this.analyticsRepo.createVisit(input);
    return {
      id: visit.id,
      createdAt: visit.createdAt.toISOString(),
    };
  }

  async heartbeatStudySession(input: {
    sessionId?: string;
    userId?: string | null;
    visitorId: string;
    track?: string | null;
    unitId?: string | null;
    incrementSeconds: number;
  }): Promise<{ sessionId: string; durationSeconds: number }> {
    const session = await this.analyticsRepo.upsertSessionHeartbeat(input);
    return {
      sessionId: session.id,
      durationSeconds: session.durationSeconds,
    };
  }

  async getDashboardSummary(days = 7): Promise<AnalyticsSummaryDto> {
    const safeDays = Math.max(1, Math.min(days, 30));
    return this.analyticsRepo.getSummary(safeDays);
  }
}
