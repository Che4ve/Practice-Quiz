import type { PrismaClient } from "@prisma/client";
import { User } from "../domain/user";
import type { UserRepository } from "../domain/user-repository";

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(user: User): Promise<User> {
    const created = await this.prisma.user.create({
      data: {
        email: user.email,
        id: user.id,
        passwordHash: user.passwordHash,
      },
    });

    return User.create(created);
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: {
        email: User.normalizeEmail(email),
      },
    });

    return user ? User.create(user) : null;
  }

  async findById(id: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: {
        id,
      },
    });

    return user ? User.create(user) : null;
  }
}
