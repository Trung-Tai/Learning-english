import type { PrismaClient } from "@prisma/client";
import type { IAnalyticsRepository } from "../interfaces/repositories";
import type { AnalyticsSummaryDto, DailyTrafficPoint } from "../interfaces/types";

export class PrismaAnalyticsRepository implements IAnalyticsRepository {
  constructor(private readonly db: PrismaClient) {}

  async createVisit(data: {
    userId?: string | null;
    visitorId: string;
    path: string;
    userAgent?: string | null;
    ipAddress?: string | null;
  }): Promise<{ id: string; createdAt: Date }> {
    return this.db.visitLog.create({
      data: {
        userId: data.userId ?? null,
        visitorId: data.visitorId,
        path: data.path.slice(0, 255),
        userAgent: data.userAgent?.slice(0, 500) ?? null,
        ipAddress: data.ipAddress?.slice(0, 100) ?? null,
      },
      select: { id: true, createdAt: true },
    });
  }

  async upsertSessionHeartbeat(data: {
    sessionId?: string;
    userId?: string | null;
    visitorId: string;
    track?: string | null;
    unitId?: string | null;
    incrementSeconds: number;
  }): Promise<{ id: string; durationSeconds: number; lastHeartbeatAt: Date }> {
    const now = new Date();
    const safeIncrement = Math.max(0, Math.min(data.incrementSeconds, 120));

    if (data.sessionId) {
      const existing = await this.db.studySession.findUnique({
        where: { id: data.sessionId },
      });
      if (existing && existing.visitorId === data.visitorId) {
        return this.db.studySession.update({
          where: { id: existing.id },
          data: {
            userId: data.userId ?? existing.userId,
            track: data.track ?? existing.track,
            unitId: data.unitId ?? existing.unitId,
            durationSeconds: { increment: safeIncrement },
            lastHeartbeatAt: now,
            isActive: true,
          },
          select: { id: true, durationSeconds: true, lastHeartbeatAt: true },
        });
      }
    }

    return this.db.studySession.create({
      data: {
        userId: data.userId ?? null,
        visitorId: data.visitorId,
        track: data.track ?? null,
        unitId: data.unitId ?? null,
        durationSeconds: safeIncrement,
        startedAt: now,
        lastHeartbeatAt: now,
        isActive: true,
      },
      select: { id: true, durationSeconds: true, lastHeartbeatAt: true },
    });
  }

  async getSummary(days = 7): Promise<AnalyticsSummaryDto> {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const activeCutoff = new Date(now.getTime() - 2 * 60 * 1000);
    const rangeStart = new Date(startOfToday.getTime() - (days - 1) * 86400 * 1000);

    const [
      totalVisits,
      todayVisits,
      uniqueVisitorRows,
      registeredUsersCount,
      sessionAgg,
      activeSessionsCount,
      visitsInRange,
      sessionsInRange,
      recentSessions,
      allUnitSessions,
    ] = await Promise.all([
      this.db.visitLog.count(),
      this.db.visitLog.count({ where: { createdAt: { gte: startOfToday } } }),
      this.db.visitLog.findMany({ distinct: ["visitorId"], select: { visitorId: true } }),
      this.db.user.count(),
      this.db.studySession.aggregate({
        _sum: { durationSeconds: true },
        _avg: { durationSeconds: true },
      }),
      this.db.studySession.count({
        where: { lastHeartbeatAt: { gte: activeCutoff } },
      }),
      this.db.visitLog.findMany({
        where: { createdAt: { gte: rangeStart } },
        select: { createdAt: true },
      }),
      this.db.studySession.findMany({
        where: { startedAt: { gte: rangeStart } },
        select: { startedAt: true, durationSeconds: true },
      }),
      this.db.studySession.findMany({
        take: 10,
        orderBy: { lastHeartbeatAt: "desc" },
        include: { user: { select: { name: true } } },
      }),
      this.db.studySession.findMany({
        where: { unitId: { not: null } },
        select: { unitId: true, track: true, durationSeconds: true },
      }),
    ]);

    const dailyMap = new Map<string, DailyTrafficPoint>();
    for (let i = 0; i < days; i++) {
      const d = new Date(rangeStart.getTime() + i * 86400 * 1000);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, { date: key, visits: 0, studyMinutes: 0 });
    }

    for (const v of visitsInRange) {
      const key = v.createdAt.toISOString().slice(0, 10);
      const point = dailyMap.get(key);
      if (point) point.visits += 1;
    }

    const secondsByDay = new Map<string, number>();
    for (const s of sessionsInRange) {
      const key = s.startedAt.toISOString().slice(0, 10);
      secondsByDay.set(key, (secondsByDay.get(key) ?? 0) + s.durationSeconds);
    }
    for (const [key, secs] of secondsByDay.entries()) {
      const point = dailyMap.get(key);
      if (point) point.studyMinutes = Math.round((secs / 60) * 10) / 10;
    }

    const unitMap = new Map<string, { unitId: string; track: string; totalSeconds: number; sessionsCount: number }>();
    for (const s of allUnitSessions) {
      if (!s.unitId) continue;
      const key = s.unitId;
      const curr = unitMap.get(key) ?? {
        unitId: s.unitId,
        track: s.track ?? "unknown",
        totalSeconds: 0,
        sessionsCount: 0,
      };
      curr.totalSeconds += s.durationSeconds;
      curr.sessionsCount += 1;
      unitMap.set(key, curr);
    }

    return {
      totalVisits,
      uniqueVisitors: uniqueVisitorRows.length,
      todayVisits,
      totalStudySeconds: sessionAgg._sum.durationSeconds ?? 0,
      activeSessionsCount,
      averageSessionSeconds: Math.round(sessionAgg._avg.durationSeconds ?? 0),
      registeredUsersCount,
      dailySeries: Array.from(dailyMap.values()),
      topUnits: Array.from(unitMap.values())
        .sort((a, b) => b.totalSeconds - a.totalSeconds)
        .slice(0, 6),
      recentSessions: recentSessions.map((s) => ({
        id: s.id,
        userName: s.user?.name ?? `Khách (${s.visitorId.slice(0, 6)})`,
        visitorId: s.visitorId,
        track: s.track,
        unitId: s.unitId,
        durationSeconds: s.durationSeconds,
        lastHeartbeatAt: s.lastHeartbeatAt.toISOString(),
        isActive: s.lastHeartbeatAt >= activeCutoff,
      })),
    };
  }
}
