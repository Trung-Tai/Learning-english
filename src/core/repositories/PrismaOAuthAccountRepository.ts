import type { PrismaClient } from "@prisma/client";
import type { IOAuthAccountRepository } from "../interfaces/repositories";
import type { OAuthUserProfile, UserEntity } from "../interfaces/types";

export class PrismaOAuthAccountRepository implements IOAuthAccountRepository {
  constructor(private readonly db: PrismaClient) {}

  async findUserByProviderAccount(provider: string, providerAccountId: string): Promise<UserEntity | null> {
    const account = await this.db.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider,
          providerAccountId,
        },
      },
      include: { user: true },
    });
    return account?.user ?? null;
  }

  async upsertAccount(userId: string, profile: OAuthUserProfile): Promise<void> {
    await this.db.oAuthAccount.upsert({
      where: {
        provider_providerAccountId: {
          provider: profile.provider,
          providerAccountId: profile.providerAccountId,
        },
      },
      update: {
        accessToken: profile.accessToken ?? null,
        refreshToken: profile.refreshToken ?? null,
        expiresAt: profile.expiresAt ?? null,
      },
      create: {
        userId,
        provider: profile.provider,
        providerAccountId: profile.providerAccountId,
        accessToken: profile.accessToken ?? null,
        refreshToken: profile.refreshToken ?? null,
        expiresAt: profile.expiresAt ?? null,
      },
    });
  }
}
