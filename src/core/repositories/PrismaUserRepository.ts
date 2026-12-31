import type { PrismaClient } from "@prisma/client";
import type { CreateUserInput, IUserRepository } from "../interfaces/repositories";
import type { UserEntity } from "../interfaces/types";

export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly db: PrismaClient) {}

  async findById(id: string): Promise<UserEntity | null> {
    return this.db.user.findUnique({ where: { id } });
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return this.db.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  }

  async create(data: CreateUserInput): Promise<UserEntity> {
    return this.db.user.create({
      data: {
        email: data.email.toLowerCase().trim(),
        name: data.name.trim(),
        passwordHash: data.passwordHash ?? null,
        avatarUrl: data.avatarUrl ?? null,
        provider: data.provider ?? "LOCAL",
        providerId: data.providerId ?? null,
      },
    });
  }

  async hasConfirmedAdult(id: string): Promise<boolean> {
    const user = await this.db.user.findUnique({ where: { id }, select: { adultConfirmedAt: true } });
    return Boolean(user?.adultConfirmedAt);
  }

  async confirmAdult(id: string): Promise<void> {
    await this.db.user.updateMany({ where: { id, adultConfirmedAt: null }, data: { adultConfirmedAt: new Date() } });
  }

  async countAll(): Promise<number> {
    return this.db.user.count();
  }
}
