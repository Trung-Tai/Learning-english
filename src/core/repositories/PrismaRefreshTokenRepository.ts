import type { PrismaClient } from "@prisma/client";
import type { IRefreshTokenRepository } from "../interfaces/repositories";

export class PrismaRefreshTokenRepository implements IRefreshTokenRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void> {
    await this.db.refreshToken.create({
      data: {
        userId: data.userId,
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
      },
    });
  }

  async findValidByHash(tokenHash: string): Promise<{ id: string; userId: string; expiresAt: Date } | null> {
    const token = await this.db.refreshToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true, revokedAt: true },
    });
    if (!token || token.revokedAt || token.expiresAt <= new Date()) {
      return null;
    }
    return { id: token.id, userId: token.userId, expiresAt: token.expiresAt };
  }

  async revokeByHash(tokenHash: string): Promise<void> {
    await this.db.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.db.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
