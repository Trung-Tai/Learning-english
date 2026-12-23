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

  async countAll(): Promise<number> {
    return this.db.user.count();
  }
}
